# Phase 2 測試指南

**日期**: 2025-12-04
**階段**: Store 整合測試

## 測試環境

- 開發服務器: http://localhost:3002
- 無編譯錯誤
- 所有 imports 正確載入

## 測試步驟

### 1. 基礎功能測試

打開瀏覽器 Console (F12)，執行以下命令：

```javascript
// 檢查初始狀態
const state = window.useGameStore.getState();
console.log('Achievement State:', state.achievementState);
console.log('Detailed Stats:', state.detailedStats);
console.log('Trade History:', state.tradeHistory);
console.log('Current Game ID:', state.currentGameId);
```

**預期結果**:
- `achievementState` 應該是 `{ achievements: {}, newlyUnlocked: [] }`
- `detailedStats` 應該是 DEFAULT 值 (totalTrades: 0, winRate: 0, 等等)
- `tradeHistory` 應該是空陣列 `[]`
- `currentGameId` 應該是一個 UUID 字串

---

### 2. 交易統計測試

**步驟**:
1. 開始遊戲 (點擊 "Start" 或 "New Game")
2. 執行 2-3 筆買賣交易
3. 檢查統計是否更新

```javascript
// 執行交易後檢查
const state = window.useGameStore.getState();
console.log('Total Trades:', state.detailedStats.totalTrades);
console.log('Win Rate:', state.detailedStats.winRate);
console.log('Current Streak:', state.detailedStats.currentWinStreak);
console.log('Trade History Length:', state.tradeHistory.length);
```

**預期結果**:
- `totalTrades` 應該等於你執行的交易次數
- `tradeHistory` 長度應該與 `totalTrades` 相同
- localStorage 應該保存統計數據

---

### 3. 成就檢查測試

```javascript
// 檢查成就是否觸發
const state = window.useGameStore.getState();
console.log('Newly Unlocked Achievements:', state.achievementState.newlyUnlocked);
console.log('All Achievements:', state.achievementState.achievements);

// 手動觸發檢查
state.actions.checkAchievements();
```

**預期結果**:
- 完成第一筆交易後，應該解鎖 `first_trade` 成就
- Console 應該輸出: `🏆 Achievement Unlocked: First Steps`
- `achievementState.achievements` 應該包含 `first_trade` 條目

---

### 4. localStorage 持久化測試

**步驟**:
1. 執行幾筆交易
2. 刷新頁面 (F5)
3. 檢查數據是否保留

```javascript
// 刷新後檢查
const state = window.useGameStore.getState();
console.log('Stats after refresh:', state.detailedStats.totalTrades);
console.log('Achievements after refresh:', Object.keys(state.achievementState.achievements));
console.log('History after refresh:', state.tradeHistory.length);
```

**預期結果**:
- 統計數據應該保留
- 已解鎖的成就應該保留
- 交易歷史應該保留

---

### 5. CSV 匯出測試

```javascript
// 測試 CSV 匯出
const state = window.useGameStore.getState();
state.actions.exportStatsCSV();
```

**預期結果**:
- 應該下載一個 CSV 檔案 `trademaster-history-{timestamp}.csv`
- 檔案應該包含所有交易記錄
- 格式: `Timestamp,Date,Game ID,Symbol,Action,Price,Shares,P&L`

---

### 6. 重置統計測試

```javascript
// 測試重置功能
const state = window.useGameStore.getState();
state.actions.resetAllStats();
```

**預期結果**:
- 顯示確認對話框
- 確認後所有數據應該清空
- localStorage 應該被清除

---

## 檢查清單

- [ ] 初始狀態正確載入
- [ ] 交易後統計正確更新
- [ ] Trade history 正確記錄
- [ ] 成就檢查正常觸發
- [ ] localStorage 持久化正常
- [ ] CSV 匯出功能正常
- [ ] 重置功能正常
- [ ] Console 無錯誤訊息
- [ ] Game Over 時統計正確更新

---

## 已知問題

無

---

## 下一步

完成所有測試後，進入 **Phase 3: 成就 UI**
- 創建 `AchievementToast.tsx`
- 創建 `AchievementsPanel.tsx`
- 整合到 `App.tsx` 和 `Header.tsx`

---

**測試完成日期**: _待填_
**測試人員**: _待填_
**測試結果**: _待填_
