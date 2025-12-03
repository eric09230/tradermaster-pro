import requests
import json
from datetime import datetime, timedelta
import sys

# Fix Windows console encoding
if sys.platform == 'win32':
    sys.stdout.reconfigure(encoding='utf-8')

# List of stocks to fetch (20 stocks total)
STOCKS = [
    # Original 10 stocks
    'AAPL', 'TSLA', 'NVDA', 'MSFT', 'AMZN', 'META', 'GOOGL', 'AMD', 'NFLX', 'COIN',
    # New 10 stocks
    'BABA', 'INTC', 'UBER', 'JPM', 'V', 'NKE', 'SBUX', 'XOM', 'BA', 'MSTR'
]

def fetch_yahoo_finance_data(symbol, period='5y'):
    """Fetch historical data from Yahoo Finance"""
    url = f"https://query1.finance.yahoo.com/v8/finance/chart/{symbol}"
    params = {
        'interval': '1d',
        'range': period
    }

    headers = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
    }

    try:
        response = requests.get(url, params=params, headers=headers)
        response.raise_for_status()
        data = response.json()

        # Extract OHLCV data
        result = data['chart']['result'][0]
        timestamps = result['timestamp']
        quote = result['indicators']['quote'][0]

        ohlcv_data = []
        for i in range(len(timestamps)):
            if (quote['open'][i] is not None and
                quote['high'][i] is not None and
                quote['low'][i] is not None and
                quote['close'][i] is not None and
                quote['volume'][i] is not None):

                ohlcv_data.append([
                    round(quote['open'][i], 2),
                    round(quote['high'][i], 2),
                    round(quote['low'][i], 2),
                    round(quote['close'][i], 2),
                    int(quote['volume'][i])
                ])

        return {
            'symbol': symbol,
            'data': ohlcv_data,
            'count': len(ohlcv_data)
        }

    except Exception as e:
        print(f"Error fetching {symbol}: {e}")
        return None

def validate_data_quality(symbol, data):
    """Validate data quality and return issues"""
    issues = []

    if len(data) < 500:
        issues.append(f"Insufficient data: {len(data)} candles (need 500+)")

    # Check for null values
    null_count = sum(1 for candle in data if any(v is None for v in candle))
    if null_count > 0:
        issues.append(f"{null_count} candles with null values")

    # Check for price anomalies (price = 0 or negative)
    anomaly_count = sum(1 for candle in data if any(candle[i] <= 0 for i in range(4)))
    if anomaly_count > 0:
        issues.append(f"{anomaly_count} candles with invalid prices")

    # Check for zero volume
    zero_volume = sum(1 for candle in data if candle[4] == 0)
    if zero_volume > len(data) * 0.1:  # More than 10% zero volume
        issues.append(f"{zero_volume} candles with zero volume ({zero_volume/len(data)*100:.1f}%)")

    return issues

def main():
    all_stocks_data = {}
    failed_stocks = []
    quality_warnings = {}

    print("=" * 60)
    print("STOCK DATA FETCHER - 5 YEAR HISTORICAL DATA")
    print("=" * 60)

    for i, symbol in enumerate(STOCKS, 1):
        print(f"\n[{i}/{len(STOCKS)}] Fetching {symbol}...")
        stock_data = fetch_yahoo_finance_data(symbol)

        if stock_data:
            # Quality check
            issues = validate_data_quality(symbol, stock_data['data'])

            if issues:
                quality_warnings[symbol] = issues
                print(f"⚠️  {symbol}: {stock_data['count']} candles (with warnings)")
                for issue in issues:
                    print(f"    - {issue}")
            else:
                print(f"✅ {symbol}: {stock_data['count']} candles (quality OK)")

            all_stocks_data[symbol] = stock_data['data']
        else:
            failed_stocks.append(symbol)
            print(f"❌ {symbol}: Failed to fetch")

    # Save to JSON file
    output_file = 'stock_data.json'
    with open(output_file, 'w') as f:
        json.dump(all_stocks_data, f, indent=2)

    # Summary
    print("\n" + "=" * 60)
    print("SUMMARY")
    print("=" * 60)
    print(f"✅ Successfully fetched: {len(all_stocks_data)}/{len(STOCKS)} stocks")

    if failed_stocks:
        print(f"❌ Failed stocks: {', '.join(failed_stocks)}")

    if quality_warnings:
        print(f"⚠️  Stocks with warnings: {len(quality_warnings)}")
        for symbol, issues in quality_warnings.items():
            print(f"   {symbol}: {', '.join(issues)}")

    print(f"\n💾 Data saved to: {output_file}")

    # Calculate total candles
    total_candles = sum(len(data) for data in all_stocks_data.values())
    avg_candles = total_candles / len(all_stocks_data) if all_stocks_data else 0
    print(f"📊 Total candles: {total_candles:,}")
    print(f"📊 Average per stock: {avg_candles:.0f} candles")
    print("=" * 60)

if __name__ == "__main__":
    main()
