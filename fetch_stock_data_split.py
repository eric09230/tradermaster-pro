import requests
import json
import os
import sys
from datetime import datetime, timedelta

# Fix Windows console encoding
if sys.platform == 'win32':
    sys.stdout.reconfigure(encoding='utf-8')

# POC: 20 stocks for testing (will expand to 250 later)
STOCKS = [
    # Initial 5 stocks (high volatility for good gameplay)
    'TSLA', 'NVDA', 'AMD', 'COIN', 'MSTR',
    # Background 15 stocks
    'AAPL', 'MSFT', 'GOOGL', 'AMZN', 'META',
    'NFLX', 'BABA', 'INTC', 'UBER', 'JPM',
    'V', 'NKE', 'SBUX', 'XOM', 'BA'
]

# Sector classification
SECTORS = {
    'Technology': ['AAPL', 'MSFT', 'NVDA', 'GOOGL', 'META', 'AMD', 'INTC', 'NFLX'],
    'Finance': ['JPM', 'V', 'COIN'],
    'Consumer': ['NKE', 'SBUX', 'TSLA', 'AMZN'],
    'Energy': ['XOM'],
    'Industrial': ['BA', 'UBER'],
    'Crypto': ['MSTR'],
    'Other': ['BABA']
}

def get_sector(symbol):
    """Get sector for a stock symbol"""
    for sector, stocks in SECTORS.items():
        if symbol in stocks:
            return sector
    return 'Other'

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

        return ohlcv_data

    except Exception as e:
        print(f"❌ Error fetching {symbol}: {e}")
        return None

def calculate_volatility(data):
    """Calculate volatility (standard deviation of returns)"""
    if len(data) < 20:
        return 0

    returns = []
    for i in range(len(data) - 1):
        current = data[i][3]  # close
        next_close = data[i + 1][3]
        if current > 0:
            returns.append((next_close - current) / current)

    if not returns:
        return 0

    mean = sum(returns) / len(returns)
    variance = sum((r - mean) ** 2 for r in returns) / len(returns)
    return variance ** 0.5

def calculate_avg_volume(data):
    """Calculate average volume"""
    if not data:
        return 0
    total_volume = sum(candle[4] for candle in data)
    return total_volume / len(data)

def generate_split_data(all_stocks_data):
    """Generate split data files and manifest"""

    # Create directories
    os.makedirs('public/data/stocks', exist_ok=True)

    # Generate manifest
    manifest = {
        "version": "1.0.0",
        "totalStocks": len(all_stocks_data),
        "stocks": {},
        "sectors": {}
    }

    print("\n" + "=" * 60)
    print("GENERATING SPLIT DATA FILES")
    print("=" * 60)

    # Save each stock as individual file
    for symbol, data in all_stocks_data.items():
        # Write stock file
        file_path = f'public/data/stocks/{symbol}.json'
        with open(file_path, 'w') as f:
            json.dump(data, f)

        # Calculate metadata
        file_size = os.path.getsize(file_path)
        volatility = calculate_volatility(data)
        avg_volume = calculate_avg_volume(data)
        sector = get_sector(symbol)

        manifest["stocks"][symbol] = {
            "sector": sector,
            "avgVolume": int(avg_volume),
            "candleCount": len(data),
            "volatility": round(volatility, 6),
            "fileSize": file_size
        }

        print(f"📁 {symbol}.json: {len(data)} candles, {file_size:,} bytes, volatility={volatility:.4f}")

        # Add to sector mapping
        if sector not in manifest["sectors"]:
            manifest["sectors"][sector] = []
        manifest["sectors"][sector].append(symbol)

    # Save manifest
    manifest_path = 'public/data/manifest.json'
    with open(manifest_path, 'w') as f:
        json.dump(manifest, f, indent=2)

    print(f"\n✅ Generated manifest.json ({os.path.getsize(manifest_path):,} bytes)")

    # Print summary
    print("\n" + "=" * 60)
    print("MANIFEST SUMMARY")
    print("=" * 60)
    print(f"Total stocks: {len(all_stocks_data)}")
    print(f"Sectors: {', '.join(manifest['sectors'].keys())}")
    print("\nTop 5 by volatility:")
    sorted_by_vol = sorted(
        manifest["stocks"].items(),
        key=lambda x: x[1]["volatility"],
        reverse=True
    )
    for i, (symbol, info) in enumerate(sorted_by_vol[:5], 1):
        print(f"  {i}. {symbol}: {info['volatility']:.4f}")

    print("\nTop 5 by volume:")
    sorted_by_vol = sorted(
        manifest["stocks"].items(),
        key=lambda x: x[1]["avgVolume"],
        reverse=True
    )
    for i, (symbol, info) in enumerate(sorted_by_vol[:5], 1):
        print(f"  {i}. {symbol}: {info['avgVolume']:,}")

    print("=" * 60)

def main():
    all_stocks_data = {}

    print("=" * 60)
    print("STOCK DATA FETCHER - SPLIT FILE MODE")
    print("=" * 60)
    print(f"Fetching {len(STOCKS)} stocks for POC...\n")

    for i, symbol in enumerate(STOCKS, 1):
        print(f"[{i}/{len(STOCKS)}] Fetching {symbol}...")
        stock_data = fetch_yahoo_finance_data(symbol)

        if stock_data:
            print(f"    ✅ {len(stock_data)} candles")
            all_stocks_data[symbol] = stock_data
        else:
            print(f"    ❌ Failed")

    if not all_stocks_data:
        print("\n❌ No data fetched. Exiting.")
        return

    # Generate split data files
    generate_split_data(all_stocks_data)

    print(f"\n🎉 All done! {len(all_stocks_data)} stocks ready for lazy loading.")
    print(f"📂 Files location: public/data/")

if __name__ == "__main__":
    main()
