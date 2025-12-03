# Lazy Loading Architecture Guide

## 概述

此文檔記錄了 TradeMaster Pro 的股票數據按需加載架構設計與實現步驟。

### 設計目標

- **快速啟動**: 首次訪問 < 2秒即可開始遊玩
- **無感知擴展**: 支持 250+ 股票，背景自動下載
- **持久化緩存**: 第二次訪問 < 0.5秒啟動（Service Worker）
- **漸進式實現**: 可先小規模驗證，再逐步擴展

---

## 架構設計

### 數據流程

```
用戶打開網站
    ↓
載入 manifest.json (5KB) + 隨機選擇初始股票列表
    ↓
並行下載初始股票 (如: 5隻或20隻)
    ↓ (~2秒完成)
用戶開始遊玩 ✅
    ↓
背景下載剩餘股票 (分批、限速、不阻塞UI)
    ↓
全部緩存到 Service Worker (持久化)
    ↓
下次訪問直接從緩存讀取 (<5ms per stock)
```

### 文件結構

```
public/
├── sw.js                          # Service Worker (持久化緩存)
├── data/
│   ├── manifest.json              # 股票元數據 (5KB)
│   └── stocks/
│       ├── AAPL.json              # 單隻股票數據 (~110KB)
│       ├── TSLA.json
│       ├── NVDA.json
│       └── ... (250個文件)

src/
├── utils/
│   ├── stockDataManager.ts       # 核心服務層
│   └── market.ts                  # 改為調用 stockDataManager
├── components/
│   ├── DownloadProgress.tsx      # (可選) 背景下載進度條
│   └── Header.tsx                 # 顯示緩存狀態
└── store/
    └── gameStore.ts               # 整合 stockDataManager
```

---

## Phase 1: 數據準備

### 1.1 生成 manifest.json

**位置**: `public/data/manifest.json`

**結構**:
```json
{
  "version": "1.0.0",
  "totalStocks": 250,
  "stocks": {
    "AAPL": {
      "sector": "Technology",
      "avgVolume": 50000000,
      "candleCount": 1250,
      "volatility": 0.025,
      "fileSize": 112340
    },
    "TSLA": { ... },
    ...
  },
  "sectors": {
    "Technology": ["AAPL", "MSFT", "NVDA", ...],
    "Finance": ["JPM", "V", "GS", ...],
    "Consumer": ["NKE", "SBUX", ...],
    ...
  }
}
```

**關鍵字段**:
- `volatility`: 用於智能選擇高波動股票（遊戲性更好）
- `sector`: 用於智能預載同類股票
- `avgVolume`: 用於排序推薦

### 1.2 拆分股票數據文件

**Python 腳本修改**: `fetch_stock_data_v2.py`

```python
import os
import json

def calculate_volatility(data):
    """計算股票波動率（標準差）"""
    if len(data) < 20:
        return 0

    returns = []
    for i in range(len(data) - 1):
        current = data[i][3]  # close
        next_close = data[i + 1][3]
        returns.append((next_close - current) / current)

    mean = sum(returns) / len(returns)
    variance = sum((r - mean) ** 2 for r in returns) / len(returns)
    return variance ** 0.5

def generate_split_data(all_stocks_data):
    """生成拆分的數據文件"""

    # 創建目錄
    os.makedirs('public/data/stocks', exist_ok=True)

    # 生成 manifest
    manifest = {
        "version": "1.0.0",
        "totalStocks": len(all_stocks_data),
        "stocks": {},
        "sectors": {}
    }

    # 保存每隻股票為獨立文件
    for symbol, data in all_stocks_data.items():
        # 寫入股票文件
        file_path = f'public/data/stocks/{symbol}.json'
        with open(file_path, 'w') as f:
            json.dump(data, f)

        # 計算元數據
        file_size = os.path.getsize(file_path)
        volatility = calculate_volatility(data)
        avg_volume = sum(candle[4] for candle in data) / len(data)

        manifest["stocks"][symbol] = {
            "sector": get_sector(symbol),  # 需要自己實現或手動分類
            "avgVolume": int(avg_volume),
            "candleCount": len(data),
            "volatility": round(volatility, 6),
            "fileSize": file_size
        }

    # 保存 manifest
    with open('public/data/manifest.json', 'w') as f:
        json.dump(manifest, f, indent=2)

    print(f"✅ Generated {len(all_stocks_data)} stock files")
    print(f"✅ Generated manifest.json")

# 使用方式: 在原有的 main() 函數最後調用
def main():
    # ... 原有的爬取邏輯 ...
    all_stocks_data = {}

    for symbol in STOCKS:
        stock_data = fetch_yahoo_finance_data(symbol)
        if stock_data:
            all_stocks_data[symbol] = stock_data['data']

    # 新增: 生成拆分數據
    generate_split_data(all_stocks_data)
```

**Sector 分類參考** (手動維護):
```python
SECTORS = {
    'Technology': ['AAPL', 'MSFT', 'NVDA', 'GOOGL', 'META', 'TSLA', 'AMD', 'INTC', ...],
    'Finance': ['JPM', 'BAC', 'WFC', 'GS', 'MS', 'V', 'MA', ...],
    'Consumer': ['NKE', 'SBUX', 'MCD', 'DIS', ...],
    'Healthcare': ['JNJ', 'UNH', 'PFE', 'ABBV', ...],
    'Energy': ['XOM', 'CVX', 'COP', ...],
    'Industrial': ['BA', 'CAT', 'GE', ...],
}

def get_sector(symbol):
    for sector, stocks in SECTORS.items():
        if symbol in stocks:
            return sector
    return 'Other'
```

---

## Phase 2: 前端核心服務層

### 2.1 StockDataManager 實現

**位置**: `src/utils/stockDataManager.ts`

**核心功能**:
1. 初始化: 載入 manifest + 隨機選擇初始股票
2. 並行下載: 初始股票批量下載
3. 背景下載: 剩餘股票分批、限速下載
4. 緩存管理: 內存緩存 + Service Worker 持久化
5. 進度通知: 實時通知下載進度

**關鍵方法**:
```typescript
class StockDataManager {
  // 初始化 (首次啟動)
  async initialize(initialCount = 20): Promise<string[]>

  // 加載單隻股票
  async loadStock(symbol: string, isBackground = false): Promise<number[][]>

  // 隨機獲取股票 (用於遊戲)
  getRandomStock(): { symbol: string; data: number[][] }

  // 獲取下載進度
  getProgress(): DownloadProgress

  // 監聽進度變化
  onProgress(callback: (progress: DownloadProgress) => void): void

  // Service Worker 接口
  async getCacheStatus(): Promise<CacheStatus>
  async clearCache(): Promise<void>
}
```

**完整實現** (見下方代碼區塊)

### 2.2 整合到 gameStore

**位置**: `src/store/gameStore.ts`

**修改內容**:
```typescript
import { stockDataManager } from '../utils/stockDataManager';

// 新增狀態
interface GameState {
  // ... 原有字段

  // 新增
  stocksDownloadProgress: number;    // 0-100
  availableStocksCount: number;      // 已下載的股票數量
  isInitializing: boolean;           // 首次初始化中
}

// 修改 initGame
actions: {
  initGame: async () => {
    const state = get();

    // 首次啟動: 初始化 StockDataManager
    if (stockDataManager.getProgress().downloaded === 0) {
      set({ isInitializing: true });

      try {
        const initialStocks = await stockDataManager.initialize(20);
        console.log('✅ Initial stocks loaded:', initialStocks);

        // 監聽背景下載進度
        stockDataManager.onProgress((progress) => {
          set({
            stocksDownloadProgress: progress.percentage,
            availableStocksCount: progress.downloaded
          });
        });

      } catch (error) {
        console.error('❌ Failed to initialize:', error);
        // Fallback: 使用原有的 generateMarketData
      } finally {
        set({ isInitializing: false });
      }
    }

    // 檢查是否顯示總結
    if (state.trades.length > 0) {
      // ... 原有邏輯
      return;
    }

    // 從緩存中隨機選擇股票
    const { symbol, data } = stockDataManager.getRandomStock();
    const ohlcData = convertToOhlcData(data);

    // ... 原有的遊戲初始化邏輯
    set({
      fullData: ohlcData,
      currentStock: symbol,
      // ...
    });
  },

  // reset() 也需要類似修改
  reset: () => {
    const { symbol, data } = stockDataManager.getRandomStock();
    // ...
  }
}
```

### 2.3 修改 market.ts

**位置**: `src/utils/market.ts`

**變更**:
```typescript
// 移除舊的 import
// import stockDataJson from '../stock_data.json';

// 改為使用 stockDataManager
import { stockDataManager } from './stockDataManager';

// generateMarketData 改為從 stockDataManager 讀取
export const generateMarketData = (totalCandles: number): { data: OhlcData[]; symbol: string } => {
  const { symbol, data } = stockDataManager.getRandomStock();

  // ... 原有的數據處理邏輯（波動率選擇、切片等）
  const result = convertToOhlcData(data);

  return { data: result, symbol };
};
```

---

## Phase 3: Service Worker (持久化緩存)

### 3.1 創建 Service Worker

**位置**: `public/sw.js`

**核心邏輯**:
```javascript
const CACHE_VERSION = 'v1.0.0';
const CACHE_NAME = `trademaster-stocks-${CACHE_VERSION}`;

// 攔截 fetch 請求
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // 只處理股票數據
  if (!url.pathname.startsWith('/data/stocks/') &&
      !url.pathname.includes('manifest.json')) {
    return;
  }

  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      // 1. 先查緩存
      const cached = await cache.match(event.request);
      if (cached) {
        return cached;
      }

      // 2. 緩存未命中，發起網路請求
      const response = await fetch(event.request);

      // 3. 緩存響應
      if (response.ok) {
        cache.put(event.request, response.clone());
      }

      return response;
    })
  );
});
```

**完整實現** (見下方代碼區塊)

### 3.2 註冊 Service Worker

**位置**: `src/main.tsx` 或 `src/App.tsx`

```typescript
// 在文件頂部，ReactDOM.render 之前
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js')
      .then((registration) => {
        console.log('✅ Service Worker registered');
      })
      .catch((error) => {
        console.error('❌ Service Worker registration failed:', error);
      });
  });
}
```

---

## Phase 4: UI 組件 (可選)

### 4.1 下載進度條

**位置**: `src/components/DownloadProgress.tsx`

```tsx
import { useGameStore } from '../store/gameStore';

export const DownloadProgress = () => {
  const progress = useGameStore(state => state.stocksDownloadProgress);
  const count = useGameStore(state => state.availableStocksCount);

  if (progress >= 100) return null;

  return (
    <div className="fixed bottom-4 right-4 bg-slate-800 p-3 rounded-lg shadow-lg">
      <div className="flex items-center gap-2 text-sm">
        <div className="text-blue-400">📦</div>
        <span className="text-gray-300">
          Loading stocks: {count}/250
        </span>
        <span className="text-gray-500">
          ({progress.toFixed(0)}%)
        </span>
      </div>
      <div className="w-48 h-1 bg-slate-700 rounded-full mt-2">
        <div
          className="h-full bg-blue-500 rounded-full transition-all"
          style={{ width: `${progress}%` }}
        />
      </div>
    </div>
  );
};
```

### 4.2 Header 顯示緩存狀態

**位置**: `src/components/Header.tsx`

```tsx
// 新增狀態
const availableStocksCount = useGameStore(state => state.availableStocksCount);
const downloadProgress = useGameStore(state => state.stocksDownloadProgress);

// 在 Header 中顯示
<div className="text-xs text-gray-500 font-mono">
  {downloadProgress < 100 ? (
    <span>📦 {availableStocksCount}/250 stocks</span>
  ) : (
    <span>✅ All stocks ready</span>
  )}
</div>
```

---

## 實現順序建議

### 小規模驗證 (POC)

**目標**: 5隻初始 + 15隻背景，總共20隻股票

**步驟**:
1. ✅ 修改 Python 腳本，生成 20隻股票的拆分文件
2. ✅ 實現 StockDataManager (簡化版，無 Service Worker)
3. ✅ 整合到 gameStore，測試隨機選股
4. ✅ 驗證背景下載邏輯
5. ✅ 控制台查看日誌，確認流程正確

**驗證清單**:
- [ ] 首次啟動 < 2秒
- [ ] 可以開始遊玩 (5隻股票已載入)
- [ ] 背景下載自動開始
- [ ] 控制台顯示下載進度
- [ ] 切換股票時從緩存讀取

### 完整實現 (Production)

**目標**: 20隻初始 + 230隻背景，總共250隻股票

**步驟**:
1. ✅ 擴展到 250隻股票
2. ✅ 加入 Service Worker
3. ✅ 測試緩存持久化
4. ✅ 加入 UI 進度條
5. ✅ 性能測試與優化

---

## 性能指標

### 首次訪問 (無緩存)

| 階段 | 時間 | 數據量 | 說明 |
|------|------|--------|------|
| 載入 manifest | 50-100ms | 5KB | 元數據 |
| 並行下載初始股票 | 1-2s | 2.2MB | 20隻股票 |
| **可開始遊玩** | **~2s** | - | ✅ 用戶無需等待 |
| 背景下載剩餘 | 30-60s | 25MB | 230隻股票 |
| 全部完成 | ~1min | 27.2MB | Service Worker 緩存 |

### 第二次訪問 (有緩存)

| 階段 | 時間 | 數據量 | 說明 |
|------|------|--------|------|
| 載入 manifest | <10ms | 0KB | Service Worker 緩存 |
| 讀取股票數據 | <5ms | 0KB | Service Worker 緩存 |
| **可開始遊玩** | **<0.5s** | - | ✅ 飛快啟動 |

---

## 故障排查

### 問題1: Service Worker 未註冊

**檢查**:
```javascript
// 控制台執行
navigator.serviceWorker.controller
// 應返回 ServiceWorker 對象
```

**解決**:
- 確認 `public/sw.js` 文件存在
- 確認在 `main.tsx` 中註冊
- 檢查 HTTPS (localhost 也可以)

### 問題2: 背景下載過慢

**檢查**:
```typescript
// StockDataManager 中調整參數
const batchSize = 5;     // 降低 → 更慢但更穩定
const batchDelay = 500;  // 增加 → 更慢但不阻塞UI
```

### 問題3: 緩存未生效

**檢查**:
```javascript
// 控制台執行
caches.keys().then(console.log)
// 應顯示 ['trademaster-stocks-v1.0.0']

caches.open('trademaster-stocks-v1.0.0').then(cache =>
  cache.keys().then(keys => console.log(keys.length))
)
// 應顯示已緩存的文件數量
```

**清除緩存**:
```javascript
// 控制台執行
caches.keys().then(keys =>
  Promise.all(keys.map(key => caches.delete(key)))
).then(() => location.reload())
```

---

## 未來擴展

### 1. 智能預載

根據用戶行為預測下一隻股票:
```typescript
// 同 sector 的高成交量股票優先預載
private triggerPreload(currentSymbol: string) {
  const sector = this.manifest.stocks[currentSymbol].sector;
  const candidates = Object.keys(this.manifest.stocks)
    .filter(s =>
      this.manifest.stocks[s].sector === sector &&
      !this.cache.has(s)
    )
    .sort((a, b) =>
      this.manifest.stocks[b].avgVolume - this.manifest.stocks[a].avgVolume
    )
    .slice(0, 3);

  candidates.forEach(symbol =>
    setTimeout(() => this.loadStock(symbol, true), 100)
  );
}
```

### 2. 股票選擇器 UI

讓用戶主動選擇股票:
```tsx
<select onChange={(e) => loadSpecificStock(e.target.value)}>
  <optgroup label="Technology">
    {techStocks.map(s => <option key={s}>{s}</option>)}
  </optgroup>
  <optgroup label="Finance">
    {financeStocks.map(s => <option key={s}>{s}</option>)}
  </optgroup>
</select>
```

### 3. 數據壓縮優化

將數據格式改為列式存儲，減少 30% 大小:
```json
// 從行式存儲
[[100, 105, 99, 104, 1000000], ...]

// 改為列式存儲
{
  "o": [100, 101, ...],
  "h": [105, 106, ...],
  "l": [99, 100, ...],
  "c": [104, 105, ...],
  "v": [1000000, 1100000, ...]
}
```

### 4. CDN 部署

將 `public/data/stocks/*.json` 部署到 CDN:
- 全球延遲降低 (50-100ms)
- 減輕服務器負擔
- 自動壓縮傳輸

---

## 參考資料

- [Service Worker API - MDN](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API)
- [Cache Storage API - MDN](https://developer.mozilla.org/en-US/docs/Web/API/CacheStorage)
- [Fetch API - MDN](https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API)
- [Progressive Web Apps (PWA)](https://web.dev/progressive-web-apps/)

---

**文檔版本**: 1.0.0
**最後更新**: 2025-01-27
**作者**: Claude Code
