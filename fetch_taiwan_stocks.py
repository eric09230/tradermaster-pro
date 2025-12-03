import requests
import json
import os
import sys
from datetime import datetime, timedelta

# Fix Windows console encoding
if sys.platform == 'win32':
    sys.stdout.reconfigure(encoding='utf-8')

# Top 250 Taiwan stocks (TWSE) - Selected by trading volume and market cap
# Using Yahoo Finance ticker format: XXXX.TW
STOCKS = [
    # === Mega Cap & High Volume (50) ===
    '2330.TW',  # TSMC
    '2454.TW',  # MediaTek
    '2317.TW',  # Hon Hai
    '2412.TW',  # Chunghwa Telecom
    '2881.TW',  # Fubon Financial
    '2882.TW',  # Cathay Financial
    '2886.TW',  # Mega Financial
    '2884.TW',  # E.Sun Financial
    '2891.TW',  # CTBC Financial
    '2892.TW',  # First Financial
    '2880.TW',  # Hua Nan Financial
    '2887.TW',  # Taishin Financial
    '2883.TW',  # Development Financial
    '5880.TW',  # Taiwan Mobile
    '3008.TW',  # Largan
    '2308.TW',  # Delta Electronics
    '2382.TW',  # Quanta
    '2357.TW',  # Asustek
    '2303.TW',  # United Microelectronics
    '3034.TW',  # Novatek
    '2379.TW',  # Realtek
    '2408.TW',  # Nanya Technology
    '3711.TW',  # ASE Technology
    '6505.TW',  # Formosa Petrochemical
    '2395.TW',  # Advantech
    '3045.TW',  # Taiwan Secom
    '2376.TW',  # Gigabyte
    '2377.TW',  # Micro-Star
    '1301.TW',  # Formosa Plastics
    '1303.TW',  # Nan Ya Plastics
    '1326.TW',  # Formosa Chemicals
    '2002.TW',  # China Steel
    '2801.TW',  # Chang Hwa Bank
    '2834.TW',  # Taiwan Business Bank
    '2890.TW',  # Sinopac Financial
    '2912.TW',  # President Chain Store
    '2885.TW',  # Yuanta Financial
    '2474.TW',  # Catcher Technology
    '6239.TW',  # Powertech
    '8046.TW',  # Nan Ya PCB
    '2345.TW',  # Accton Technology
    '2301.TW',  # Lite-On Technology
    '3231.TW',  # Wistron
    '2324.TW',  # Compal Electronics
    '3443.TW',  # Global Unichip
    '2353.TW',  # Acer
    '3037.TW',  # Unimicron
    '2385.TW',  # Chicony Electronics
    '2409.TW',  # AU Optronics
    '2347.TW',  # Synnex Technology

    # === Large Cap (50) ===
    '2207.TW',  # Hotai Motor
    '2633.TW',  # Taiwan High Speed Rail
    '9904.TW',  # Pao Chian Industrial
    '2327.TW',  # Yageo
    '2344.TW',  # Walsin Lihwa
    '1216.TW',  # Uni-President
    '1590.TW',  # Asia Cement
    '2609.TW',  # Yang Ming Marine
    '2610.TW',  # China Airlines
    '2615.TW',  # Wan Hai Lines
    '2618.TW',  # Eva Airways
    '5871.TW',  # F-Chailease
    '9910.TW',  # Feng TAY Enterprise
    '2603.TW',  # Evergreen Marine
    '4904.TW',  # Far Eastern New Century
    '1101.TW',  # Taiwan Cement
    '9921.TW',  # Ju Teng International
    '2201.TW',  # Yulon Motor
    '2204.TW',  # China Motor
    '2227.TW',  # Yulon Nissan Motor
    '2368.TW',  # Kinpo Electronics
    '3481.TW',  # Innolux
    '6669.TW',  # Wiwynn
    '6531.TW',  # Chilisin Electronics
    '3702.TW',  # WPG Holdings
    '2542.TW',  # Inventec
    '2371.TW',  # Daxin Materials
    '2915.TW',  # Taiwan Sakura
    '2939.TW',  # Hiwin Technologies
    '3673.TW',  # TPK Holding
    '5269.TW',  # Asmedia Technology
    '1102.TW',  # Asia Cement
    '1402.TW',  # Far Eastern New Century
    '1504.TW',  # Tong Yang
    '1605.TW',  # Walsin Lihwa
    '2548.TW',  # Huaku Development
    '2836.TW',  # Bank of Kaohsiung
    '2837.TW',  # Wan Pao Bank
    '2838.TW',  # Union Bank of Taiwan
    '2845.TW',  # Far Eastern International Bank
    '2849.TW',  # An Tai Bank
    '2851.TW',  # Chung Shing Bank
    '2852.TW',  # Dah An Bank
    '2313.TW',  # Sino-American Silicon
    '2323.TW',  # China Ecotek
    '2325.TW',  # Jess-Link Products
    '2329.TW',  # Huaku Development
    '2337.TW',  # Macronix
    '2338.TW',  # Lite-On Semi
    '2340.TW',  # Advantech Linkou

    # === Mid Cap (75) ===
    '2342.TW',  # Compeq Manufacturing
    '2349.TW',  # APEX International
    '2351.TW',  # ASE Embedded Electronics
    '2352.TW',  # Wistron NeWeb
    '2354.TW',  # Foxconn Technology
    '2355.TW',  # Acer Incorporated
    '2356.TW',  # Inventec Appliances
    '2360.TW',  # China Steel Structure
    '2362.TW',  # Chi Mei Materials
    '2363.TW',  # Chi Mei Optoelectronics
    '2367.TW',  # Micro-Star International
    '2369.TW',  # Kinpo Electronics
    '2373.TW',  # Tatung
    '2374.TW',  # Arima Communications
    '2375.TW',  # Kai Hsing
    '2383.TW',  # Tom Electronics
    '2384.TW',  # Rechi Precision
    '2388.TW',  # Weikeng Industrial
    '2390.TW',  # Yuanta Securities
    '2392.TW',  # Cheng Loong
    '2393.TW',  # Billion Electric
    '2397.TW',  # Advantech Precision
    '2399.TW',  # Yung Chi Paint
    '2401.TW',  # Kai Ming Machinery
    '2404.TW',  # Han Yu Chemical
    '2405.TW',  # Float Glass
    '2406.TW',  # Cathay Real Estate
    '2410.TW',  # Cable TV International
    '2413.TW',  # Chunghwa Picture Tubes
    '2414.TW',  # Great Wall Enterprise
    '2415.TW',  # All Ring Tech
    '2417.TW',  # Foxsemicon Integrated
    '2419.TW',  # TSC Auto ID Technology
    '2420.TW',  # Shin Kong Synthetic Fibers
    '2421.TW',  # Chung Hwa Pulp
    '2423.TW',  # Greatek Electronics
    '2424.TW',  # Bairong Electromechanical
    '2425.TW',  # Cheng Shin Rubber
    '2426.TW',  # Sinyi Realty
    '2427.TW',  # San Fang Chemical
    '2428.TW',  # Yanfeng Automotive Trim
    '2429.TW',  # Chien Tai Cement
    '2430.TW',  # Yang Tze Chemicals
    '2431.TW',  # Lien Hwa Industrial
    '2433.TW',  # Hota Industrial Mfg
    '2434.TW',  # Toung Loong Textile
    '2436.TW',  # Yieh Phui Enterprise
    '2437.TW',  # Shin Foong Specialty
    '2438.TW',  # Jiangsu Shagang
    '2439.TW',  # Mei Foo Enterprises
    '2440.TW',  # Tah Tong Textile
    '2441.TW',  # Chao Feng
    '2442.TW',  # Taiwan Chicony Electronics
    '2443.TW',  # Systex
    '2444.TW',  # Yuan Ze
    '2448.TW',  # Eclat Textile
    '2449.TW',  # Jing Mao Enterprise
    '2450.TW',  # Hsin Kuang Steel
    '2453.TW',  # Kai Shing Management
    '2455.TW',  # Chun Yu Works
    '2456.TW',  # Shin Foong Specialty
    '2457.TW',  # Flytech Technology
    '2458.TW',  # I-Chiun Precision Industry
    '2459.TW',  # King Slide Works
    '2460.TW',  # Jiunn Long Rubber
    '2461.TW',  # Gwo-Chern Optical
    '2462.TW',  # Lung Hwa Electronics
    '2463.TW',  # Chi Mei Lighting Tech
    '2464.TW',  # Myson Century
    '2465.TW',  # Mega Trans Logistics
    '2466.TW',  # Formosa Taffeta
    '2467.TW',  # South-East Cement
    '2468.TW',  # China Steel Chemical
    '2471.TW',  # Asia Vital Components
    '2472.TW',  # Taiwan Optical Platform
    '2475.TW',  # Tyntek

    # === Small-Mid Cap (75) ===
    '2476.TW',  # Unisteel Technology
    '2477.TW',  # Wei Chuan Foods
    '2478.TW',  # Ta Chin Securities
    '2480.TW',  # Great Taipei Gas
    '2481.TW',  # Kai-Fa Steel Industrial
    '2482.TW',  # Shinkong Insurance
    '2483.TW',  # SinoPac Securities
    '2484.TW',  # Yuanta Securities Finance
    '2485.TW',  # Chailease Finance
    '2486.TW',  # Inventec Besta
    '2488.TW',  # Hannstar Display
    '2489.TW',  # Ruentex Industries
    '2491.TW',  # Wang Way
    '2492.TW',  # Walsin Technology
    '2493.TW',  # Innodisk
    '2495.TW',  # General Interface Solution
    '2496.TW',  # Taiwan Hon Chuan Enterprise
    '2497.TW',  # Shin Nan
    '2498.TW',  # HTC Corporation
    '2499.TW',  # Tong Hsing Electronic Industries
    '2501.TW',  # Kuo Toong International
    '2504.TW',  # Kwong Lung Enterprise
    '2505.TW',  # Kuo Yang Construction
    '2506.TW',  # Tai Shing
    '2509.TW',  # Chung Shing Textile
    '2511.TW',  # Tatlee Engineering
    '2514.TW',  # Chung Pei
    '2515.TW',  # Chung Kang
    '2516.TW',  # Everpro Technologies
    '2520.TW',  # Agold
    '2524.TW',  # Kwang Yang Motor
    '2527.TW',  # Hota Industrial
    '2528.TW',  # Hung Poo Real Estate
    '2530.TW',  # Hung Fuh
    '2534.TW',  # Hong Jia Le Industrial
    '2535.TW',  # Da Cin Construction
    '2536.TW',  # Wangray International
    '2537.TW',  # Lien Chang
    '2538.TW',  # Chi Hsin Construction
    '2539.TW',  # Kwang Ming Industrial
    '2540.TW',  # Phoenix Tourism International
    '2543.TW',  # Marketech International
    '2545.TW',  # Pacific Electric Wire & Cable
    '2546.TW',  # Roo Hsing
    '2547.TW',  # Jih Sun Financial
    '2601.TW',  # Oceanic Holdings
    '2605.TW',  # Hsin Chong Construction
    '2606.TW',  # Taiwan Sakura
    '2607.TW',  # Glory Union Industrial
    '2608.TW',  # Walsin Lihwa
    '2611.TW',  # Lung Yen Life Service
    '2612.TW',  # Chung Hwa Pulp
    '2613.TW',  # Hua Eng Wire & Cable
    '2614.TW',  # Dong-I
    '2616.TW',  # Shan Loong Transportation
    '2617.TW',  # Tai Yuen Textile
    '2634.TW',  # Everlight Electronics
    '2636.TW',  # Taiwan Tai-cheng
    '2637.TW',  # Shin-Etsu Polymer
    '2638.TW',  # United Integrated Services
    '2642.TW',  # Hota Industrial
    '2701.TW',  # Everest Textile
    '2702.TW',  # China Steel Chemical
    '2704.TW',  # Everpro Technologies
    '2707.TW',  # Chun Yuan Steel Industry
    '3005.TW',  # Shin Zu Shing
    '3016.TW',  # Epistar
    '3023.TW',  # Shin Kong Insurance
    '3035.TW',  # Cherng Tay Technology
    '3036.TW',  # Wenwei Plastics
    '3044.TW',  # Nexpower Technology
    '3047.TW',  # Elite Material
]

SECTORS = {
    'Semiconductors': ['2330.TW', '2454.TW', '3008.TW', '3034.TW', '2303.TW', '2379.TW', '2408.TW', '3711.TW'],
    'Technology': ['2317.TW', '2382.TW', '2357.TW', '2308.TW', '2395.TW', '2301.TW', '3231.TW', '2324.TW', '2353.TW'],
    'Finance': ['2881.TW', '2882.TW', '2886.TW', '2884.TW', '2891.TW', '2892.TW', '2880.TW', '2887.TW', '2883.TW',
                '2885.TW', '2801.TW', '2834.TW', '2890.TW', '2836.TW', '2837.TW', '2838.TW', '2845.TW', '2849.TW', '2851.TW', '2852.TW'],
    'Materials': ['1301.TW', '1303.TW', '2002.TW', '6505.TW', '1326.TW', '1102.TW', '1402.TW', '1504.TW', '1605.TW'],
    'Communication': ['2412.TW', '5880.TW'],
    'Consumer': ['2912.TW', '1216.TW', '2201.TW', '2204.TW', '2227.TW'],
    'Energy': ['6505.TW', '1326.TW'],
    'Industrial': ['2207.TW', '2633.TW', '9904.TW', '9910.TW', '9921.TW'],
    'Transportation': ['2609.TW', '2610.TW', '2615.TW', '2618.TW', '2603.TW']
}

def get_sector(symbol):
    """Get sector for a stock symbol"""
    for sector, stocks in SECTORS.items():
        if symbol in stocks:
            return sector
    return 'Other'

def get_stock_name(symbol):
    """Get stock name for display"""
    # Simplified names for known stocks
    names = {
        '2330.TW': 'TSMC',
        '2454.TW': 'MediaTek',
        '2317.TW': 'HonHai',
        '2412.TW': 'Chunghwa',
        '3008.TW': 'Largan',
        '2308.TW': 'Delta',
        '2382.TW': 'Quanta',
        '2357.TW': 'Asustek',
        '2303.TW': 'UMC',
        '3034.TW': 'Novatek',
        '2379.TW': 'Realtek',
        '2881.TW': 'Fubon',
        '2882.TW': 'Cathay',
        '2886.TW': 'Mega',
        '2884.TW': 'E.Sun',
        '2891.TW': 'CTBC',
        '1301.TW': 'Formosa',
        '1303.TW': 'NanYa',
        '2002.TW': 'ChinaSteel',
    }
    return names.get(symbol, symbol.replace('.TW', ''))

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
    os.makedirs('public/data_tw/stocks', exist_ok=True)

    # Generate manifest
    manifest = {
        "version": "1.0.0",
        "marketType": "TW_STOCK",
        "totalStocks": len(all_stocks_data),
        "stocks": {},
        "sectors": {}
    }

    print("\n" + "=" * 60)
    print(f"GENERATING TAIWAN STOCK DATA FILES ({len(all_stocks_data)} STOCKS)")
    print("=" * 60)

    # Save each stock as individual file
    for i, (symbol, data) in enumerate(all_stocks_data.items(), 1):
        # Convert symbol format: 2330.TW -> 2330_TW for filename
        file_symbol = symbol.replace('.', '_')

        # Write stock file
        file_path = f'public/data_tw/stocks/{file_symbol}.json'
        with open(file_path, 'w') as f:
            json.dump(data, f)

        # Calculate metadata
        file_size = os.path.getsize(file_path)
        volatility = calculate_volatility(data)
        avg_volume = calculate_avg_volume(data)
        sector = get_sector(symbol)
        name = get_stock_name(symbol)

        manifest["stocks"][symbol] = {
            "name": name,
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
    manifest_path = 'public/data_tw/manifest.json'
    with open(manifest_path, 'w', encoding='utf-8') as f:
        json.dump(manifest, f, indent=2, ensure_ascii=False)

    print(f"\n✅ Generated manifest.json ({os.path.getsize(manifest_path):,} bytes)")

    # Print summary
    print("\n" + "=" * 60)
    print("MANIFEST SUMMARY")
    print("=" * 60)
    print(f"Market Type: Taiwan Stock Exchange (TWSE)")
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
    all_stocks_data = {}
    failed_stocks = []

    print("=" * 60)
    print("TAIWAN STOCK DATA FETCHER - TOP 250 TWSE STOCKS")
    print("=" * 60)
    print(f"Fetching {len(STOCKS)} stocks (10 years historical data)...\n")

    for i, symbol in enumerate(STOCKS, 1):
        name = get_stock_name(symbol)
        print(f"[{i}/{len(STOCKS)}] Fetching {name} ({symbol})...", end=' ', flush=True)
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

    print(f"\n📂 Files location: public/data_tw/")
    print(f"   - manifest.json")
    print(f"   - stocks/*.json ({len(all_stocks_data)} files)")

if __name__ == "__main__":
    main()
