# 問題上下文 - 多市場切換錯誤

## 問題描述

**症狀**: 切換到台股或加密貨幣時 TradingChart 組件報錯，但隨機模式可以正常運行。

**錯誤信息**:
```
lightweight-charts.development.mjs:129
Uncaught Error: Value is null
    at Object._internal_callback (TradingChart.tsx:414:21)

App.tsx:66
An error occurred in the <TradingChart> component.
```

## 系統架構

### 1. 多市場系統
- **美股 (US_STOCK)**: 236支股票，代碼格式如 `AAPL`
- **台股 (TW_STOCK)**: 20支股票，代碼格式如 `2330.TW` (包含 `.`)
- **加密貨幣 (CRYPTO)**: 19種幣，代碼格式如 `BTC-USD` (包含 `-`)
- **隨機 (RANDOM)**: 隨機選擇上述三種市場之一

### 2. 數據結構
```
public/
├── data/               # 美股
│   ├── manifest.json
│   └── stocks/*.json (236 files, 如 AAPL.json)
├── data_tw/            # 台股
│   ├── manifest.json
│   └── stocks/*.json (20 files, 如 2330_TW.json)
└── data_crypto/        # 加密貨幣
    ├── manifest.json
    └── stocks/*.json (19 files, 如 BTC_USD.json)
```

### 3. 文件轉換規則
- 台股: `2330.TW` → `2330_TW.json`
- 加密貨幣: `BTC-USD` → `BTC_USD.json`
- 美股: `AAPL` → `AAPL.json`

## 核心文件說明

### 1. `types.ts`
- 定義 `MarketType` 枚舉
- 定義 `GameState` 接口
- 包含 `userSettings.marketType`

### 2. `utils/stockDataManager.ts`
- 管理多市場數據載入
- `initialize(count, marketType)` - 初始化指定市場
- `getDataPath(symbol)` - 根據 symbol 格式決定路徑
- `getManifestPath(marketType)` - 根據市場類型返回 manifest 路徑

### 3. `store/gameStore.ts`
- `setMarketType(marketType)` - 切換市場的主要邏輯
- 步驟:
  1. 更新 userSettings.marketType
  2. 清空舊遊戲狀態 (fullData, visibleData, etc.)
  3. 重新初始化 stockDataManager
  4. 調用 initGame(true)

### 4. `components/TradingChart.tsx`
- 使用 lightweight-charts 渲染圖表
- 依賴 `visibleData` 來渲染 K 線
- 問題可能出在數據為空時仍嘗試渲染

### 5. `components/AccountPanel.tsx`
- 市場選擇器 UI
- 點擊市場類型按鈕 → 調用 `actions.setMarketType(type)`

## 已知問題

### 問題 1: Chart Series Null Reference
- **位置**: `TradingChart.tsx:414`
- **原因**: 市場切換時 `visibleData` 被清空，但 crosshair 事件處理器仍在運行
- **已修復**: 添加 `volumeSeries` 和 `candlestickSeries` 的 null 檢查

### 問題 2: 隨機模式可以運行，但台股/加密貨幣直接選擇失敗
- **可能原因**:
  1. 數據路徑問題
  2. Symbol 格式處理問題
  3. Chart 初始化時序問題
  4. 數據格式差異

## 需要調查的方向

1. **檢查數據是否正確載入**
   - manifest.json 是否成功載入？
   - 股票數據 JSON 是否成功下載？

2. **檢查 Symbol 格式處理**
   - `2330.TW` 是否正確轉換為 `2330_TW.json`？
   - `BTC-USD` 是否正確轉換為 `BTC_USD.json`？

3. **檢查 Chart 組件生命週期**
   - 數據清空後 Chart 是否正確重置？
   - 新數據載入時 Chart 是否正確更新？

## 測試步驟

1. 打開瀏覽器控制台 (F12 → Console)
2. 硬刷新頁面 (Ctrl+Shift+R)
3. 點擊 Account → 選擇台股 🇹🇼
4. 觀察控制台日誌

**預期日誌**:
```
🔄 Switching market type to: TW_STOCK
🧹 Cleared old game state
📥 Loading manifest from: /data_tw/manifest.json
✅ Manifest loaded: 20 stocks, market type: TW_STOCK
📦 Selected initial stocks: [...]
✅ StockDataManager initialized
🎲 Selected stock: 2330.TW (1214 candles available)
✅ New game started successfully
```

## 相關代碼片段

### stockDataManager.getDataPath()
```typescript
private getDataPath(symbol: string): string {
  const fileSymbol = symbol.replace(/[\.-]/g, '_');

  switch (this.currentMarketType) {
    case MarketType.US_STOCK:
      return `/data/stocks/${fileSymbol}.json`;
    case MarketType.TW_STOCK:
      return `/data_tw/stocks/${fileSymbol}.json`;
    case MarketType.CRYPTO:
      return `/data_crypto/stocks/${fileSymbol}.json`;
    default:
      return `/data/stocks/${fileSymbol}.json`;
  }
}
```

### gameStore.setMarketType()
```typescript
setMarketType: async (marketType: MarketType) => {
  // 1. Update settings
  set(state => ({
    userSettings: { ...state.userSettings, marketType }
  }));

  // 2. Clear old state
  set({
    fullData: [],
    visibleData: [],
    currentIndex: 0,
    currentStock: '',
    // ... other resets
  });

  // 3. Reinitialize
  await stockDataManager.initialize(20, marketType);

  // 4. Start new game
  await get().actions.initGame(true);
}
```

## 提供給其他 AI 的文件清單

如果需要其他 AI 協助，請提供以下文件：

### 必需文件 (核心邏輯)
1. ✅ `types.ts` - 類型定義
2. ✅ `utils/stockDataManager.ts` - 數據管理
3. ✅ `store/gameStore.ts` - 狀態管理 (特別是 setMarketType 和 initGame)
4. ✅ `components/TradingChart.tsx` - 圖表組件 (錯誤發生處)
5. ✅ `utils/market.ts` - 市場數據生成

### 可選文件 (上下文)
6. `components/AccountPanel.tsx` - UI 觸發點
7. `App.tsx` - 應用入口
8. `MARKET_TYPES_README.md` - 功能文檔
9. `ISSUE_CONTEXT.md` - 本文件

### 數據樣例
10. `public/data_tw/manifest.json` - 台股 manifest (前30行)
11. `public/data_crypto/manifest.json` - 加密貨幣 manifest (前30行)

### 錯誤信息
12. **瀏覽器控制台的完整錯誤堆棧**
13. **切換市場時的完整日誌輸出**

## 快速診斷命令

在瀏覽器控制台執行：

```javascript
// 檢查當前市場類型
console.log(window.stockDataManager.getStatus());

// 檢查已快取的股票
console.log(window.stockDataManager.getCachedSymbols());

// 檢查 manifest 路徑
fetch('/data_tw/manifest.json').then(r => r.json()).then(console.log);

// 檢查台股數據文件
fetch('/data_tw/stocks/2330_TW.json').then(r => r.json()).then(d => console.log('2330.TW data length:', d.length));
```

---

**最後更新**: 2025-11-29
**問題狀態**: 🔴 未解決 - TradingChart 切換台股/加密貨幣時報錯
