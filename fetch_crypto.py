import requests
import json
import os
import sys
from datetime import datetime, timedelta

# Fix Windows console encoding
if sys.platform == 'win32':
    sys.stdout.reconfigure(encoding='utf-8')

# Top 50 Cryptocurrencies by market cap and trading volume
# Using Yahoo Finance ticker format: XXX-USD
CRYPTOS = [
    # Top 10 by Market Cap
    'BTC-USD',   # Bitcoin
    'ETH-USD',   # Ethereum
    'BNB-USD',   # Binance Coin
    'XRP-USD',   # Ripple
    'SOL-USD',   # Solana
    'ADA-USD',   # Cardano
    'DOGE-USD',  # Dogecoin
    'TRX-USD',   # TRON
    'TON-USD',   # Toncoin
    'LINK-USD',  # Chainlink

    # Layer 1 & Smart Contract Platforms (15)
    'AVAX-USD',  # Avalanche
    'DOT-USD',   # Polkadot
    'MATIC-USD', # Polygon
    'ATOM-USD',  # Cosmos
    'LTC-USD',   # Litecoin
    'BCH-USD',   # Bitcoin Cash
    'NEAR-USD',  # NEAR Protocol
    'UNI-USD',   # Uniswap
    'ICP-USD',   # Internet Computer
    'APT-USD',   # Aptos
    'FIL-USD',   # Filecoin
    'ARB-USD',   # Arbitrum
    'OP-USD',    # Optimism
    'INJ-USD',   # Injective
    'SUI-USD',   # Sui

    # DeFi & Exchange Tokens (10)
    'AAVE-USD',  # Aave
    'MKR-USD',   # Maker
    'LDO-USD',   # Lido DAO
    'CRV-USD',   # Curve DAO
    'RUNE-USD',  # THORChain
    'SNX-USD',   # Synthetix
    'COMP-USD',  # Compound
    'SUSHI-USD', # SushiSwap
    '1INCH-USD', # 1inch
    'GRT-USD',   # The Graph

    # Meme Coins (10)
    'SHIB-USD',  # Shiba Inu
    'PEPE-USD',  # Pepe
    'WIF-USD',   # Dogwifhat
    'BONK-USD',  # Bonk
    'FLOKI-USD', # Floki Inu
    'ELON-USD',  # Dogelon Mars
    'BABYDOGE-USD', # Baby Doge Coin
    'SAMO-USD',  # Samoyedcoin
    'LADYS-USD', # Milady Meme Coin
    'TURBO-USD', # Turbo

    # Oracles & Infrastructure (5)
    'VET-USD',   # VeChain
    'THETA-USD', # Theta Network
    'FTM-USD',   # Fantom
    'ALGO-USD',  # Algorand
    'XTZ-USD',   # Tezos
]

SECTORS = {
    'Layer1': ['BTC-USD', 'ETH-USD', 'BNB-USD', 'ADA-USD', 'SOL-USD', 'DOT-USD', 'AVAX-USD',
               'ATOM-USD', 'NEAR-USD', 'ICP-USD', 'APT-USD', 'SUI-USD', 'FIL-USD', 'TRX-USD',
               'TON-USD', 'LTC-USD', 'BCH-USD', 'VET-USD', 'THETA-USD', 'FTM-USD', 'ALGO-USD', 'XTZ-USD'],
    'Payment': ['XRP-USD', 'LTC-USD'],
    'DeFi': ['UNI-USD', 'LINK-USD', 'AAVE-USD', 'MKR-USD', 'LDO-USD', 'CRV-USD', 'RUNE-USD',
             'SNX-USD', 'COMP-USD', 'SUSHI-USD', '1INCH-USD', 'GRT-USD', 'INJ-USD'],
    'Layer2': ['MATIC-USD', 'ARB-USD', 'OP-USD'],
    'Meme': ['DOGE-USD', 'SHIB-USD', 'PEPE-USD', 'WIF-USD', 'BONK-USD', 'FLOKI-USD',
             'ELON-USD', 'BABYDOGE-USD', 'SAMO-USD', 'LADYS-USD', 'TURBO-USD']
}

def get_sector(symbol):
    """Get sector for a crypto symbol"""
    for sector, cryptos in SECTORS.items():
        if symbol in cryptos:
            return sector
    return 'Other'

def get_crypto_name(symbol):
    """Get crypto name for display"""
    names = {
        'BTC-USD': 'Bitcoin',
        'ETH-USD': 'Ethereum',
        'BNB-USD': 'BinanceCoin',
        'XRP-USD': 'Ripple',
        'SOL-USD': 'Solana',
        'ADA-USD': 'Cardano',
        'DOGE-USD': 'Dogecoin',
        'TRX-USD': 'TRON',
        'TON-USD': 'Toncoin',
        'LINK-USD': 'Chainlink',
        'AVAX-USD': 'Avalanche',
        'DOT-USD': 'Polkadot',
        'MATIC-USD': 'Polygon',
        'ATOM-USD': 'Cosmos',
        'LTC-USD': 'Litecoin',
        'BCH-USD': 'BitcoinCash',
        'NEAR-USD': 'NEAR',
        'UNI-USD': 'Uniswap',
        'ICP-USD': 'InternetComputer',
        'APT-USD': 'Aptos',
        'FIL-USD': 'Filecoin',
        'ARB-USD': 'Arbitrum',
        'OP-USD': 'Optimism',
        'INJ-USD': 'Injective',
        'SUI-USD': 'Sui',
        'AAVE-USD': 'Aave',
        'MKR-USD': 'Maker',
        'LDO-USD': 'LidoDAO',
        'CRV-USD': 'Curve',
        'RUNE-USD': 'THORChain',
        'SNX-USD': 'Synthetix',
        'COMP-USD': 'Compound',
        'SUSHI-USD': 'SushiSwap',
        '1INCH-USD': '1inch',
        'GRT-USD': 'TheGraph',
        'SHIB-USD': 'ShibaInu',
        'PEPE-USD': 'Pepe',
        'WIF-USD': 'Dogwifhat',
        'BONK-USD': 'Bonk',
        'FLOKI-USD': 'FlokiInu',
        'ELON-USD': 'DogelonMars',
        'BABYDOGE-USD': 'BabyDoge',
        'SAMO-USD': 'Samoyedcoin',
        'LADYS-USD': 'Milady',
        'TURBO-USD': 'Turbo',
        'VET-USD': 'VeChain',
        'THETA-USD': 'Theta',
        'FTM-USD': 'Fantom',
        'ALGO-USD': 'Algorand',
        'XTZ-USD': 'Tezos'
    }
    return names.get(symbol, symbol)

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

                # Crypto prices can have more decimals
                ohlcv_data.append([
                    round(quote['open'][i], 8),
                    round(quote['high'][i], 8),
                    round(quote['low'][i], 8),
                    round(quote['close'][i], 8),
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

def generate_split_data(all_crypto_data):
    """Generate split data files and manifest"""

    # Create directories
    os.makedirs('public/data_crypto/stocks', exist_ok=True)

    # Generate manifest
    manifest = {
        "version": "1.0.0",
        "marketType": "CRYPTO",
        "totalStocks": len(all_crypto_data),
        "stocks": {},
        "sectors": {}
    }

    print("\n" + "=" * 60)
    print(f"GENERATING CRYPTOCURRENCY DATA FILES ({len(all_crypto_data)} COINS)")
    print("=" * 60)

    # Save each crypto as individual file
    for i, (symbol, data) in enumerate(all_crypto_data.items(), 1):
        # Convert symbol format: BTC-USD -> BTC_USD for filename
        file_symbol = symbol.replace('-', '_')

        # Write crypto file
        file_path = f'public/data_crypto/stocks/{file_symbol}.json'
        with open(file_path, 'w') as f:
            json.dump(data, f)

        # Calculate metadata
        file_size = os.path.getsize(file_path)
        volatility = calculate_volatility(data)
        avg_volume = calculate_avg_volume(data)
        sector = get_sector(symbol)
        name = get_crypto_name(symbol)

        manifest["stocks"][symbol] = {
            "name": name,
            "sector": sector,
            "avgVolume": int(avg_volume),
            "candleCount": len(data),
            "volatility": round(volatility, 6),
            "fileSize": file_size
        }

        if i % 5 == 0 or i == len(all_crypto_data):
            print(f"📁 Progress: {i}/{len(all_crypto_data)} coins processed ({i/len(all_crypto_data)*100:.1f}%)")

        # Add to sector mapping
        if sector not in manifest["sectors"]:
            manifest["sectors"][sector] = []
        manifest["sectors"][sector].append(symbol)

    # Save manifest
    manifest_path = 'public/data_crypto/manifest.json'
    with open(manifest_path, 'w', encoding='utf-8') as f:
        json.dump(manifest, f, indent=2, ensure_ascii=False)

    print(f"\n✅ Generated manifest.json ({os.path.getsize(manifest_path):,} bytes)")

    # Print summary
    print("\n" + "=" * 60)
    print("MANIFEST SUMMARY")
    print("=" * 60)
    print(f"Market Type: Cryptocurrency")
    print(f"Total coins: {len(all_crypto_data)}")
    print(f"Sectors: {len(manifest['sectors'])}")
    for sector, cryptos in sorted(manifest['sectors'].items(), key=lambda x: len(x[1]), reverse=True):
        print(f"  - {sector}: {len(cryptos)} coins")

    print("\nTop 10 by volatility:")
    sorted_by_vol = sorted(
        manifest["stocks"].items(),
        key=lambda x: x[1]["volatility"],
        reverse=True
    )
    for i, (symbol, info) in enumerate(sorted_by_vol[:10], 1):
        print(f"  {i:2d}. {info['name']:12s} ({symbol:10s}): {info['volatility']:.4f} ({info['sector']})")

    print("\nTop 10 by volume:")
    sorted_by_vol = sorted(
        manifest["stocks"].items(),
        key=lambda x: x[1]["avgVolume"],
        reverse=True
    )
    for i, (symbol, info) in enumerate(sorted_by_vol[:10], 1):
        print(f"  {i:2d}. {info['name']:12s} ({symbol:10s}): {info['avgVolume']:>15,} ({info['sector']})")

    # Calculate total size
    total_size = sum(info['fileSize'] for info in manifest['stocks'].values())
    print(f"\nTotal data size: {total_size:,} bytes ({total_size/1024/1024:.2f} MB)")
    print("=" * 60)

def main():
    all_crypto_data = {}
    failed_cryptos = []

    print("=" * 60)
    print("CRYPTOCURRENCY DATA FETCHER - TOP 50 CRYPTOS")
    print("=" * 60)
    print(f"Fetching {len(CRYPTOS)} cryptocurrencies (10 years historical data)...\n")

    for i, symbol in enumerate(CRYPTOS, 1):
        name = get_crypto_name(symbol)
        print(f"[{i}/{len(CRYPTOS)}] Fetching {name} ({symbol})...", end=' ', flush=True)
        crypto_data = fetch_yahoo_finance_data(symbol)

        if crypto_data and len(crypto_data) >= 500:
            print(f"✅ {len(crypto_data)} candles")
            all_crypto_data[symbol] = crypto_data
        else:
            if crypto_data:
                print(f"⚠️  Only {len(crypto_data)} candles (skipped)")
            else:
                print(f"❌ Failed")
            failed_cryptos.append(symbol)

    if not all_crypto_data:
        print("\n❌ No data fetched. Exiting.")
        return

    # Generate split data files
    generate_split_data(all_crypto_data)

    # Final summary
    print(f"\n🎉 Successfully fetched {len(all_crypto_data)}/{len(CRYPTOS)} coins!")
    if failed_cryptos:
        print(f"⚠️  Failed/skipped coins ({len(failed_cryptos)}): {', '.join(failed_cryptos)}")

    print(f"\n📂 Files location: public/data_crypto/")
    print(f"   - manifest.json")
    print(f"   - stocks/*.json ({len(all_crypto_data)} files)")

if __name__ == "__main__":
    main()
