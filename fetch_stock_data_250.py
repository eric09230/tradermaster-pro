import requests
import json
import os
import sys
from datetime import datetime, timedelta

# Fix Windows console encoding
if sys.platform == 'win32':
    sys.stdout.reconfigure(encoding='utf-8')

# Top 250 S&P 500 stocks by average trading volume
# Selected from high liquidity stocks for better trading experience
STOCKS = [
    # Mega Cap Tech (Top 20)
    'AAPL', 'MSFT', 'NVDA', 'GOOGL', 'AMZN', 'META', 'TSLA', 'AMD', 'NFLX', 'INTC',
    'CSCO', 'ORCL', 'CRM', 'AVGO', 'QCOM', 'TXN', 'ADBE', 'UBER', 'PYPL', 'ABNB',

    # Finance (30)
    'JPM', 'BAC', 'WFC', 'GS', 'MS', 'C', 'BLK', 'SCHW', 'AXP', 'USB',
    'PNC', 'TFC', 'COF', 'BK', 'STT', 'SIVB', 'KEY', 'CFG', 'HBAN', 'RF',
    'MTB', 'FITB', 'CMA', 'ZION', 'NTRS', 'V', 'MA', 'COIN', 'SOFI', 'SQ',

    # Healthcare (25)
    'UNH', 'JNJ', 'LLY', 'ABBV', 'MRK', 'TMO', 'ABT', 'DHR', 'PFE', 'AMGN',
    'BMY', 'CVS', 'MDT', 'GILD', 'CI', 'ISRG', 'VRTX', 'REGN', 'ZTS', 'SYK',
    'BSX', 'HCA', 'EW', 'ILMN', 'BIIB',

    # Energy (20)
    'XOM', 'CVX', 'COP', 'SLB', 'EOG', 'MPC', 'PSX', 'VLO', 'OXY', 'HES',
    'HAL', 'KMI', 'WMB', 'DVN', 'FANG', 'BKR', 'MRO', 'APA', 'OKE', 'TRGP',

    # Consumer Discretionary (30)
    'AMZN', 'TSLA', 'HD', 'MCD', 'NKE', 'SBUX', 'LOW', 'TJX', 'BKNG', 'CMG',
    'MAR', 'ABNB', 'GM', 'F', 'DHI', 'LEN', 'YUM', 'ORLY', 'AZO', 'ROST',
    'EBAY', 'DPZ', 'ULTA', 'LVS', 'MGM', 'WYNN', 'ETSY', 'W', 'CHWY', 'CPRI',

    # Consumer Staples (15)
    'WMT', 'PG', 'KO', 'PEP', 'COST', 'PM', 'MO', 'CL', 'MDLZ', 'GIS',
    'KHC', 'HSY', 'K', 'CPB', 'CAG',

    # Industrials (25)
    'BA', 'CAT', 'GE', 'HON', 'UPS', 'RTX', 'LMT', 'DE', 'MMM', 'UNP',
    'GD', 'NOC', 'CSX', 'NSC', 'FDX', 'EMR', 'ETN', 'ITW', 'PH', 'CARR',
    'PCAR', 'IR', 'ROK', 'DOV', 'CHRW',

    # Communication Services (15)
    'GOOGL', 'META', 'NFLX', 'DIS', 'CMCSA', 'VZ', 'T', 'TMUS', 'CHTR', 'PARA',
    'FOXA', 'OMC', 'IPG', 'NWSA', 'MTCH',

    # Utilities (10)
    'NEE', 'DUK', 'SO', 'D', 'AEP', 'EXC', 'SRE', 'PEG', 'XEL', 'ED',

    # Real Estate (10)
    'AMT', 'PLD', 'CCI', 'EQIX', 'PSA', 'SPG', 'O', 'WELL', 'AVB', 'EQR',

    # Materials (15)
    'LIN', 'APD', 'SHW', 'ECL', 'FCX', 'NEM', 'DOW', 'DD', 'PPG', 'NUE',
    'VMC', 'MLM', 'ALB', 'CE', 'CF',

    # Semiconductors (15)
    'NVDA', 'AMD', 'INTC', 'QCOM', 'TXN', 'AVGO', 'MU', 'ADI', 'LRCX', 'KLAC',
    'AMAT', 'MCHP', 'SNPS', 'CDNS', 'MRVL',

    # Software & Cloud (20)
    'MSFT', 'ORCL', 'CRM', 'ADBE', 'NOW', 'INTU', 'PANW', 'SNOW', 'DDOG', 'CRWD',
    'ZS', 'NET', 'TEAM', 'WDAY', 'FTNT', 'ANSS', 'CDNS', 'SNPS', 'MSTR', 'PLTR',

    # E-commerce & Retail (10)
    'AMZN', 'WMT', 'HD', 'COST', 'TGT', 'LOW', 'BBY', 'ROST', 'DG', 'DLTR',

    # Media & Entertainment (10)
    'DIS', 'NFLX', 'CMCSA', 'WBD', 'PARA', 'LYV', 'SPOT', 'RBLX', 'EA', 'TTWO',
]

# Remove duplicates and limit to 250
STOCKS = list(dict.fromkeys(STOCKS))[:250]

# Comprehensive sector classification
SECTORS = {
    'Technology': ['AAPL', 'MSFT', 'GOOGL', 'META', 'CSCO', 'ORCL', 'CRM', 'ADBE', 'INTC',
                   'QCOM', 'TXN', 'AVGO', 'NOW', 'INTU', 'PANW', 'IBM', 'HPQ', 'DELL'],
    'Semiconductors': ['NVDA', 'AMD', 'MU', 'ADI', 'LRCX', 'KLAC', 'AMAT', 'MCHP', 'SNPS',
                       'CDNS', 'MRVL', 'ON', 'MPWR', 'SWKS', 'QRVO'],
    'Software': ['MSFT', 'ORCL', 'CRM', 'ADBE', 'NOW', 'INTU', 'PANW', 'SNOW', 'DDOG', 'CRWD',
                 'ZS', 'NET', 'TEAM', 'WDAY', 'FTNT', 'ANSS'],
    'Finance': ['JPM', 'BAC', 'WFC', 'GS', 'MS', 'C', 'BLK', 'SCHW', 'AXP', 'USB',
                'PNC', 'TFC', 'COF', 'BK', 'STT', 'V', 'MA', 'COIN', 'SOFI', 'SQ',
                'PYPL', 'KEY', 'CFG', 'HBAN', 'RF', 'MTB', 'FITB', 'CMA', 'ZION', 'NTRS'],
    'Healthcare': ['UNH', 'JNJ', 'LLY', 'ABBV', 'MRK', 'TMO', 'ABT', 'DHR', 'PFE', 'AMGN',
                   'BMY', 'CVS', 'MDT', 'GILD', 'CI', 'ISRG', 'VRTX', 'REGN', 'ZTS', 'SYK',
                   'BSX', 'HCA', 'EW', 'ILMN', 'BIIB'],
    'Energy': ['XOM', 'CVX', 'COP', 'SLB', 'EOG', 'MPC', 'PSX', 'VLO', 'OXY', 'HES',
               'HAL', 'KMI', 'WMB', 'DVN', 'FANG', 'BKR', 'MRO', 'APA', 'OKE', 'TRGP'],
    'Consumer': ['AMZN', 'WMT', 'HD', 'MCD', 'NKE', 'SBUX', 'LOW', 'TJX', 'BKNG', 'CMG',
                 'MAR', 'ABNB', 'TGT', 'COST', 'BBY', 'ROST', 'DG', 'DLTR', 'ULTA', 'LVS',
                 'MGM', 'WYNN', 'DPZ', 'YUM', 'ORLY', 'AZO', 'ETSY', 'W', 'CHWY', 'CPRI'],
    'Automotive': ['TSLA', 'GM', 'F', 'RIVN', 'LCID'],
    'Staples': ['PG', 'KO', 'PEP', 'PM', 'MO', 'CL', 'MDLZ', 'GIS', 'KHC', 'HSY', 'K', 'CPB', 'CAG'],
    'Industrial': ['BA', 'CAT', 'GE', 'HON', 'UPS', 'RTX', 'LMT', 'DE', 'MMM', 'UNP',
                   'GD', 'NOC', 'CSX', 'NSC', 'FDX', 'EMR', 'ETN', 'ITW', 'PH', 'CARR',
                   'PCAR', 'IR', 'ROK', 'DOV', 'CHRW'],
    'Communication': ['DIS', 'CMCSA', 'VZ', 'T', 'TMUS', 'CHTR', 'PARA', 'FOXA', 'OMC', 'IPG',
                      'NWSA', 'MTCH'],
    'Media': ['NFLX', 'DIS', 'WBD', 'PARA', 'LYV', 'SPOT', 'RBLX', 'EA', 'TTWO'],
    'Utilities': ['NEE', 'DUK', 'SO', 'D', 'AEP', 'EXC', 'SRE', 'PEG', 'XEL', 'ED'],
    'RealEstate': ['AMT', 'PLD', 'CCI', 'EQIX', 'PSA', 'SPG', 'O', 'WELL', 'AVB', 'EQR'],
    'Materials': ['LIN', 'APD', 'SHW', 'ECL', 'FCX', 'NEM', 'DOW', 'DD', 'PPG', 'NUE',
                  'VMC', 'MLM', 'ALB', 'CE', 'CF'],
    'Crypto': ['COIN', 'MSTR'],
    'Other': ['UBER', 'ABNB', 'BABA', 'PLTR']
}

def get_sector(symbol):
    """Get sector for a stock symbol"""
    for sector, stocks in SECTORS.items():
        if symbol in stocks:
            return sector
    return 'Other'

def fetch_yahoo_finance_data(symbol, period='10y'):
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
        response = requests.get(url, params=params, headers=headers, timeout=10)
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
        "version": "1.1.0",
        "totalStocks": len(all_stocks_data),
        "stocks": {},
        "sectors": {}
    }

    print("\n" + "=" * 60)
    print("GENERATING SPLIT DATA FILES (250 STOCKS)")
    print("=" * 60)

    # Save each stock as individual file
    for i, (symbol, data) in enumerate(all_stocks_data.items(), 1):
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

        if i % 10 == 0 or i == len(all_stocks_data):
            print(f"📁 Progress: {i}/{len(all_stocks_data)} stocks processed ({i/len(all_stocks_data)*100:.1f}%)")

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
    print(f"Sectors: {len(manifest['sectors'])}")
    for sector, stocks in sorted(manifest['sectors'].items(), key=lambda x: len(x[1]), reverse=True):
        print(f"  - {sector}: {len(stocks)} stocks")

    print("\nTop 10 by volatility:")
    sorted_by_vol = sorted(
        manifest["stocks"].items(),
        key=lambda x: x[1]["volatility"],
        reverse=True
    )
    for i, (symbol, info) in enumerate(sorted_by_vol[:10], 1):
        print(f"  {i:2d}. {symbol:6s}: {info['volatility']:.4f} ({info['sector']})")

    print("\nTop 10 by volume:")
    sorted_by_vol = sorted(
        manifest["stocks"].items(),
        key=lambda x: x[1]["avgVolume"],
        reverse=True
    )
    for i, (symbol, info) in enumerate(sorted_by_vol[:10], 1):
        print(f"  {i:2d}. {symbol:6s}: {info['avgVolume']:>15,} ({info['sector']})")

    # Calculate total size
    total_size = sum(info['fileSize'] for info in manifest['stocks'].values())
    print(f"\nTotal data size: {total_size:,} bytes ({total_size/1024/1024:.2f} MB)")
    print("=" * 60)

def main():
    all_stocks_data = {}
    failed_stocks = []

    print("=" * 60)
    print("STOCK DATA FETCHER - 250 S&P 500 STOCKS")
    print("=" * 60)
    print(f"Fetching {len(STOCKS)} stocks (10 years historical data)...\n")

    for i, symbol in enumerate(STOCKS, 1):
        print(f"[{i}/{len(STOCKS)}] Fetching {symbol}...", end=' ', flush=True)
        stock_data = fetch_yahoo_finance_data(symbol)

        if stock_data and len(stock_data) >= 500:
            print(f"✅ {len(stock_data)} candles")
            all_stocks_data[symbol] = stock_data
        else:
            if stock_data:
                print(f"⚠️  Only {len(stock_data)} candles (skipped)")
            else:
                print(f"❌ Failed")
            failed_stocks.append(symbol)

    if not all_stocks_data:
        print("\n❌ No data fetched. Exiting.")
        return

    # Generate split data files
    generate_split_data(all_stocks_data)

    # Final summary
    print(f"\n🎉 Successfully fetched {len(all_stocks_data)}/{len(STOCKS)} stocks!")
    if failed_stocks:
        print(f"⚠️  Failed/skipped stocks ({len(failed_stocks)}): {', '.join(failed_stocks)}")

    print(f"\n📂 Files location: public/data/")
    print(f"   - manifest.json")
    print(f"   - stocks/*.json ({len(all_stocks_data)} files)")

if __name__ == "__main__":
    main()
