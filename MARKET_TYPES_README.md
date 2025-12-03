# Multi-Market Trading System

## 概述

TradeMaster Pro 現在支援**四種市場類型**切換,讓玩家體驗不同市場的交易特性:

- 🇺🇸 **美股 (US Stocks)** - 236支S&P 500精選股票
- 🇹🇼 **台股 (Taiwan Stocks)** - 20支台灣證券交易所(TWSE)股票
- ₿ **加密貨幣 (Cryptocurrency)** - 19種主流加密貨幣
- 🎲 **隨機 (Random)** - 每次隨機選擇上述三種市場之一

## 如何切換市場

1. 點擊右上角的 **Account** 按鈕打開 Account Dashboard
2. 在 **Preferences** 區域找到 **Market Type** 選項
3. 點擊你想要的市場類型按鈕
4. 系統會自動重新載入該市場的股票資料並開始新遊戲

## 市場資料詳情

### 🇺🇸 美股 (US Stocks)
- **數量**: 236支股票
- **產業分類**: Technology, Semiconductors, Finance, Healthcare, Energy, Consumer, Automotive, Industrial, Media, Crypto 等17個產業
- **資料深度**: 5年歷史資料 (~1250根K線)
- **資料大小**: 11.5 MB (完整資料集,按需載入)
- **範例股票**: AAPL, TSLA, NVDA, MSFT, AMZN, META, GOOGL, AMD, NFLX 等

**Top 5高波動股票**:
1. MSTR (MicroStrategy) - 6.03%
2. COIN (Coinbase) - 5.46%
3. W (Wayfair) - 5.02%
4. SOFI (SoFi Technologies) - 4.67%
5. RBLX (Roblox) - 4.44%

### 🇹🇼 台股 (Taiwan Stocks)
- **數量**: 20支股票
- **產業分類**: Semiconductors, Technology, Finance, Materials, Communication
- **資料深度**: 5年歷史資料 (~1214根K線)
- **資料大小**: 0.90 MB
- **範例股票**:
  - **半導體**: 2330 (台積電), 2454 (聯發科), 3008 (大立光), 2303 (聯電)
  - **科技**: 2317 (鴻海), 2382 (廣達), 2357 (華碩), 2308 (台達電)
  - **金融**: 2881 (富邦金), 2882 (國泰金), 2886 (兆豐金), 2884 (玉山金)

**Top 5高波動股票**:
1. 2454.TW (MediaTek/聯發科) - 2.45%
2. 2382.TW (Quanta/廣達) - 2.38%
3. 3034.TW (Novatek/聯詠) - 2.28%
4. 3008.TW (Largan/大立光) - 2.19%
5. 2379.TW (Realtek/瑞昱) - 2.18%

### ₿ 加密貨幣 (Cryptocurrency)
- **數量**: 19種加密貨幣
- **產業分類**: Layer1, Layer2, DeFi, Payment, Meme
- **資料深度**: 5年歷史資料 (~1826根K線,部分較新幣種資料較少)
- **資料大小**: 1.79 MB
- **範例幣種**:
  - **Layer1**: BTC, ETH, BNB, SOL, ADA, DOT, AVAX
  - **DeFi**: UNI, LINK, AAVE
  - **Layer2**: MATIC, ARB, OP
  - **Meme**: DOGE, SHIB, WIF, BONK, FLOKI

**Top 5高波動幣種**:
1. UNI-USD (Uniswap) - 393.37% ⚠️ (極高波動)
2. ARB-USD (Arbitrum) - 69.72%
3. OP-USD (Optimism) - 54.32%
4. SHIB-USD (Shiba Inu) - 14.05%
5. BONK-USD (Bonk) - 13.37%

**注意**: 加密貨幣波動率遠高於股票市場,提供更刺激的交易體驗!

## 技術實現

### 資料結構
```
public/
├── data/              # 美股資料 (US Stocks)
│   ├── manifest.json
│   └── stocks/*.json (236 files)
├── data_tw/           # 台股資料 (Taiwan Stocks)
│   ├── manifest.json
│   └── stocks/*.json (20 files)
└── data_crypto/       # 加密貨幣資料 (Cryptocurrency)
    ├── manifest.json
    └── stocks/*.json (19 files)
```

### 爬蟲腳本

**獲取台股資料**:
```bash
python fetch_taiwan_stocks.py
```

**獲取加密貨幣資料**:
```bash
python fetch_crypto.py
```

**獲取美股資料** (已有):
```bash
python fetch_stock_data_250.py
```

### 核心功能

#### 1. 懶加載系統 (Lazy Loading)
- 每種市場獨立的 manifest.json 索引檔案
- 初始載入20支股票 (快速啟動,<1秒)
- 智能庫存監控,自動補充股票池
- 按需下載,節省70-90%流量

#### 2. 隨機模式 (Random Mode)
當選擇「隨機」模式時:
1. 系統隨機從三種市場中選擇一個
2. 玩家不知道會是哪個市場,增加驚喜感
3. 每次新遊戲可能是不同市場的股票

#### 3. 市場切換流程
```typescript
setMarketType(MarketType.TW_STOCK) →
  清除快取 →
  載入台股manifest →
  下載20支台股 →
  開始新遊戲
```

## 遊戲玩法差異

### 美股特色
- ✅ 最多選擇 (236支)
- ✅ 多樣產業
- ✅ 高流動性
- ⚠️ 波動率適中

### 台股特色
- ✅ 半導體權重高 (台積電、聯發科等)
- ✅ 亞洲市場特性
- ⚠️ 選擇較少 (20支)
- 📊 波動率: 中等 (2-2.5%)

### 加密貨幣特色
- 🔥 **極高波動率** (最高可達393%)
- 🎢 價格波動劇烈,適合激進交易者
- 💰 Meme幣種提供瘋狂體驗
- ⚠️ 高風險高回報

### 隨機模式特色
- 🎲 每次都是驚喜
- 🌍 體驗全球市場
- 🎯 考驗全方位交易能力

## 使用建議

**新手玩家**:
- 建議從 **美股** 開始 (波動適中,選擇多)
- 熟悉後嘗試 **台股** (亞洲市場特性)

**進階玩家**:
- 挑戰 **加密貨幣** (極高波動,測試風險管理能力)
- 使用 **隨機模式** 測試全方位交易技巧

## 性能優化

- ✅ 市場切換時自動清除舊快取
- ✅ 每種市場獨立的資料管理
- ✅ 智能預載,確保流暢體驗
- ✅ 進度追蹤,顯示下載狀態

## 未來擴展

可能的新增市場:
- 🇯🇵 日股 (Nikkei 225)
- 🇭🇰 港股 (Hang Seng Index)
- 🇪🇺 歐股 (Euro Stoxx 50)
- 🇨🇳 A股 (Shanghai/Shenzhen)

---

**Last Updated**: 2025-11-29
**Version**: 1.0.0
**Status**: ✅ Production Ready
