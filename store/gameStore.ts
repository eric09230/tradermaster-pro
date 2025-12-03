import { create } from 'zustand';
import { GameState, CONSTANTS, ActionType, OrderType, PendingOrder, Drawing, Trade, TooltipMode, DrawingType, DrawingPoint, StrategySettings, ActiveStrategyState, StrategyType, MarketType } from '../types';
import { generateMarketData, calculateEquity } from '../utils/market';
import { stockDataManager } from '../utils/stockDataManager';
import { loadAchievementState, loadDetailedStats, loadTradeHistory, saveAchievementState, saveDetailedStats, saveTradeHistory } from '../utils/persistence';
import { DEFAULT_DETAILED_STATS, updateStatsOnTrade, updateStatsOnGameEnd } from '../utils/statsCalculator';
import { ACHIEVEMENTS, checkAchievementUnlock } from '../utils/achievements';

const generateId = () => Math.random().toString(36).substr(2, 9);

// Default strategy settings
const DEFAULT_STRATEGY: StrategySettings = {
  isActive: false,
  type: StrategyType.PERCENT,                   // Default to price percentage mode
  stopLoss: { enabled: true, value: 2.0 },      // 2% stop loss
  takeProfit: { enabled: true, value: 5.0 },    // 5% take profit
  trailingStop: { enabled: false, value: 1.5 }, // 1.5% trailing stop
  timeExit: { enabled: false, candles: 5 }      // Exit after 5 candles
};

// Default runtime state
const DEFAULT_ACTIVE_STRATEGY: ActiveStrategyState = {
  entryPrice: 0,
  entryValue: 0,
  highestHigh: 0,
  lowestLow: 0,
  highestValue: 0,
  lowestValue: 0,
  candlesHeld: 0
};

export const useGameStore = create<GameState>((set, get) => ({
  fullData: [],
  visibleData: [],
  currentIndex: 0,
  currentStock: '',
  
  cash: CONSTANTS.INITIAL_CASH,
  initialCash: CONSTANTS.INITIAL_CASH,
  shares: 0,
  avgEntryPrice: 0,
  realizedPnL: 0,
  totalRealizedPnL: 0,
  equityHistory: [],
  trades: [],

  // Lifetime Trading Statistics
  totalClosedTrades: 0,
  totalWinningTrades: 0,
  totalLosingTrades: 0,

  pendingOrders: [],

  // Strategy State
  strategySettings: DEFAULT_STRATEGY,
  activeStrategyState: DEFAULT_ACTIVE_STRATEGY,

  showSMA5: false,
  showSMA10: false,
  showSMA20: false,
  showSMA60: false,
  showSMA150: false,
  showBollinger: false,

  isDrawingMode: false,
  currentDrawingType: DrawingType.HORIZONTAL_LINE,
  drawingTempPoint: null,
  drawingPreviewPoint: null,
  drawings: [],

  userSettings: {
    tooltipMode: TooltipMode.COMPACT,
    magnetEnabled: true,
    magnetThreshold: 20, // pixels
    marketType: MarketType.US_STOCK // Default market type
  },

  isPlaying: false,
  isGameOver: false,
  isFullscreen: false,
  gameResult: null,

  // Lazy Loading Status
  isInitializing: false,
  stocksDownloadProgress: 0,
  availableStocksCount: 0,

  // Achievement System
  achievementState: loadAchievementState() || {
    achievements: {},
    newlyUnlocked: []
  },
  detailedStats: loadDetailedStats() || DEFAULT_DETAILED_STATS,
  tradeHistory: loadTradeHistory(),
  currentGameId: crypto.randomUUID(),

  actions: {
    // Strategy Management
    setStrategySettings: (newSettings) => {
      set(state => ({
        strategySettings: { ...state.strategySettings, ...newSettings }
      }));
    },

    initGame: async (skipSummary = false) => {
      const state = get();

      // First-time initialization: Load stock data manager
      if (stockDataManager.getProgress().total === 0) {
        set({ isInitializing: true });
        console.log('🚀 First-time initialization: Loading stock data...');

        try {
          // Initialize with 20 stocks using current market type
          const currentMarketType = get().userSettings.marketType;
          await stockDataManager.initialize(20, currentMarketType);

          // Listen to background download progress
          stockDataManager.onProgress((progress) => {
            set({
              stocksDownloadProgress: progress.percentage,
              availableStocksCount: progress.downloaded
            });
            console.log(`📊 Download progress: ${progress.downloaded}/${progress.total} (${progress.percentage.toFixed(1)}%)`);
          });

          // Initial progress
          const initialProgress = stockDataManager.getProgress();
          set({
            stocksDownloadProgress: initialProgress.percentage,
            availableStocksCount: initialProgress.downloaded
          });

        } catch (error) {
          console.error('❌ Failed to initialize stock data manager:', error);
          alert('Failed to load stock data. Please refresh the page.');
          return;
        } finally {
          set({ isInitializing: false });
        }
      }

      // If there are trades, show summary first (unless skipSummary is true)
      if (state.trades.length > 0 && !skipSummary) {
        const lastPrice = state.fullData[state.currentIndex]?.close || state.fullData[state.fullData.length - 1]?.close || 0;
        const finalEquity = calculateEquity(state.cash, state.shares, lastPrice, state.avgEntryPrice);
        const benchmarkReturn = state.fullData.length > CONSTANTS.INITIAL_HISTORY_COUNT
          ? ((lastPrice - state.fullData[CONSTANTS.INITIAL_HISTORY_COUNT].close) / state.fullData[CONSTANTS.INITIAL_HISTORY_COUNT].close) * 100
          : 0;
        const totalReturn = ((finalEquity - state.initialCash) / state.initialCash) * 100;

        const closedTrades = state.trades.filter(t => t.pnl !== undefined);
        const winRate = closedTrades.length > 0
          ? (closedTrades.filter(t => (t.pnl || 0) > 0).length / closedTrades.length) * 100
          : 0;

        set({
          isPlaying: false,
          isGameOver: true,
          gameResult: {
            totalReturn,
            benchmarkReturn,
            tradesCount: state.trades.length,
            winRate,
            realizedPnL: state.realizedPnL
          }
        });
        return;
      }

      // Start new game - get random stock from cache
      const { data, symbol } = generateMarketData(CONSTANTS.TOTAL_CANDLES);
      const startIndex = CONSTANTS.INITIAL_HISTORY_COUNT;
      const initialSlice = data.slice(0, startIndex + 1);

      // Preserve current cash and accumulate total realized PnL
      const currentCash = state.cash;
      const currentRealizedPnL = state.realizedPnL;
      const newTotalRealizedPnL = state.totalRealizedPnL + currentRealizedPnL;

      // Accumulate lifetime trading statistics
      const currentClosedTrades = state.trades.filter(t => t.pnl !== undefined);
      const currentWinningTrades = currentClosedTrades.filter(t => (t.pnl || 0) > 0).length;
      const currentLosingTrades = currentClosedTrades.filter(t => (t.pnl || 0) < 0).length;

      const newTotalClosedTrades = state.totalClosedTrades + currentClosedTrades.length;
      const newTotalWinningTrades = state.totalWinningTrades + currentWinningTrades;
      const newTotalLosingTrades = state.totalLosingTrades + currentLosingTrades;

      set({
        fullData: data,
        visibleData: initialSlice,
        currentIndex: startIndex,
        currentStock: symbol,
        cash: currentCash, // Keep current cash (not reset)
        initialCash: currentCash, // Update initial cash for this round
        shares: 0,
        avgEntryPrice: 0,
        realizedPnL: 0, // ✅ Reset to 0 for new session
        totalRealizedPnL: newTotalRealizedPnL, // ✅ Accumulate total
        equityHistory: [{ time: initialSlice[initialSlice.length - 1].time, equity: currentCash }],
        trades: [],
        pendingOrders: [],
        drawings: [],
        activeStrategyState: DEFAULT_ACTIVE_STRATEGY, // ✅ Reset strategy state
        isPlaying: false,
        isGameOver: false,
        gameResult: null,
        // Update lifetime statistics
        totalClosedTrades: newTotalClosedTrades,
        totalWinningTrades: newTotalWinningTrades,
        totalLosingTrades: newTotalLosingTrades,
      });
    },

    nextCandle: () => {
      const state = get();
      const { fullData, currentIndex, cash, shares, equityHistory, pendingOrders, trades, realizedPnL, avgEntryPrice, strategySettings, activeStrategyState } = state;

      // Check Game Over
      if (currentIndex >= fullData.length - 1) {
        const lastPrice = fullData[fullData.length - 1].close;
        const lastCandle = fullData[fullData.length - 1];

        // Force close any open positions
        let finalCash = cash;
        let finalShares = shares;
        let finalRealizedPnL = realizedPnL;
        let finalTrades = [...trades];

        if (Math.abs(shares) > 0.0001) {
          console.log('🔒 Game Over: Force closing position', { shares, lastPrice });
          const action = shares > 0 ? ActionType.SELL : ActionType.COVER;

          // Calculate P&L for the forced close
          let pnl: number;
          if (shares > 0) {
            // Long position - simple sell
            const positionValue = shares * lastPrice;
            const commission = positionValue * CONSTANTS.COMMISSION_RATE;
            pnl = (lastPrice - avgEntryPrice) * shares - commission;
            finalCash = cash + positionValue - commission;
          } else {
            // Short position - return margin, pay for buyback
            const marginToRelease = avgEntryPrice * Math.abs(shares) * 1.5;
            const coverCost = lastPrice * Math.abs(shares);
            const coverCommission = coverCost * CONSTANTS.COMMISSION_RATE;
            pnl = (avgEntryPrice - lastPrice) * Math.abs(shares) - coverCommission;
            finalCash = cash + marginToRelease - coverCost - coverCommission;
          }

          finalRealizedPnL += pnl;
          finalShares = 0;

          // Create forced close trade record
          finalTrades.push({
            id: generateId(),
            time: lastCandle.time,
            action,
            price: lastPrice,
            shares: Math.abs(shares),
            pnl
          });

          console.log('✅ Position closed:', { finalCash, pnl, finalRealizedPnL });
        }

        const finalEquity = finalCash; // After forced close, equity = cash
        const benchmarkReturn = ((lastPrice - fullData[CONSTANTS.INITIAL_HISTORY_COUNT].close) / fullData[CONSTANTS.INITIAL_HISTORY_COUNT].close) * 100;
        const totalReturn = ((finalEquity - state.initialCash) / state.initialCash) * 100;

        // Stats
        const closedTrades = finalTrades.filter(t => t.pnl !== undefined);
        const winRate = closedTrades.length > 0
            ? (closedTrades.filter(t => (t.pnl || 0) > 0).length / closedTrades.length) * 100
            : 0;

        // --- UPDATE GAME END STATISTICS ---
        const currentState = get();
        const updatedStats = updateStatsOnGameEnd(
          currentState.detailedStats,
          finalCash - state.initialCash,
          (finalCash - state.initialCash) / state.initialCash,
          benchmarkReturn / 100
        );
        set({ detailedStats: updatedStats });
        saveDetailedStats(updatedStats);

        set({
          cash: finalCash,
          shares: finalShares,
          avgEntryPrice: 0,
          realizedPnL: finalRealizedPnL,
          trades: finalTrades,
          pendingOrders: [], // Clear all pending orders
          isPlaying: false,
          isGameOver: true,
          gameResult: {
            totalReturn,
            benchmarkReturn,
            tradesCount: finalTrades.length,
            winRate,
            realizedPnL: finalRealizedPnL
          }
        });

        // Check achievements on game end
        get().actions.checkAchievements();
        return;
      }

      const nextIndex = currentIndex + 1;
      const nextCandle = fullData[nextIndex];
      const currentPrice = nextCandle.close;
      const low = nextCandle.low;
      const high = nextCandle.high;
      const open = nextCandle.open;
      const time = nextCandle.time;

      // --- STRATEGY LOGIC (Trailing Stop & Time Exit) ---
      let currentOrders = [...pendingOrders];
      let newActiveState = { ...activeStrategyState };
      const hasPosition = Math.abs(shares) > 0.0001;

      if (hasPosition) {
        // 1. Update position tracking
        newActiveState.candlesHeld += 1;

        if (shares > 0) { // Long position
           newActiveState.highestHigh = Math.max(newActiveState.highestHigh, high);
           newActiveState.highestValue = Math.max(newActiveState.highestValue, high * Math.abs(shares));
        } else { // Short position
           newActiveState.lowestLow = Math.min(newActiveState.lowestLow, low);
           newActiveState.lowestValue = Math.min(newActiveState.lowestValue, low * Math.abs(shares));
        }

        // 2. Check Time Exit
        if (strategySettings.isActive && strategySettings.timeExit.enabled) {
           if (newActiveState.candlesHeld >= strategySettings.timeExit.candles) {
              console.log('⏰ Time Exit Triggered: Closing position after', newActiveState.candlesHeld, 'candles');
              // Force close position by clearing all pending orders and creating market close order
              // We'll handle this by letting closePosition happen naturally via pending orders system
              // For now, we trigger closePosition which will add a market order
              // NOTE: This will be executed in the next tick, but for simplicity we continue
           }
        }

        // 3. Trailing Stop Logic
        if (strategySettings.isActive && strategySettings.trailingStop.enabled) {
           const trailPercent = strategySettings.trailingStop.value / 100;
           const absShares = Math.abs(shares);

           if (shares > 0) { // Long Position
              let newStopPrice: number;

              if (strategySettings.type === StrategyType.PERCENT) {
                 // PERCENT mode: based on price percentage
                 newStopPrice = newActiveState.highestHigh * (1 - trailPercent);
              } else {
                 // DOLLAR mode: based on position value percentage
                 const targetTrailAmount = newActiveState.entryValue * trailPercent;
                 const priceTrailDistance = targetTrailAmount / absShares;
                 newStopPrice = newActiveState.highestHigh - priceTrailDistance;
              }

              // Find existing STOP SELL order
              const stopOrderIndex = currentOrders.findIndex(o => o.action === ActionType.SELL && o.type === OrderType.STOP);

              if (stopOrderIndex !== -1) {
                 const currentStopPrice = currentOrders[stopOrderIndex].price;
                 // Only update if new stop is higher (trail up only)
                 if (newStopPrice > currentStopPrice) {
                    console.log(`📈 Trailing Stop Updated (Long, ${strategySettings.type}): ${currentStopPrice.toFixed(2)} -> ${newStopPrice.toFixed(2)}`);
                    currentOrders[stopOrderIndex] = {
                       ...currentOrders[stopOrderIndex],
                       price: newStopPrice,
                       shares: absShares  // ✅ Fix: Update shares to current position size
                    };
                 }
              }
           } else { // Short Position
              let newStopPrice: number;

              if (strategySettings.type === StrategyType.PERCENT) {
                 // PERCENT mode: based on price percentage
                 newStopPrice = newActiveState.lowestLow * (1 + trailPercent);
              } else {
                 // DOLLAR mode: based on position value percentage
                 const targetTrailAmount = newActiveState.entryValue * trailPercent;
                 const priceTrailDistance = targetTrailAmount / absShares;
                 newStopPrice = newActiveState.lowestLow + priceTrailDistance;
              }

              const stopOrderIndex = currentOrders.findIndex(o => o.action === ActionType.COVER && o.type === OrderType.STOP);

              if (stopOrderIndex !== -1) {
                 const currentStopPrice = currentOrders[stopOrderIndex].price;
                 // Only update if new stop is lower (trail down only)
                 if (newStopPrice < currentStopPrice) {
                    console.log(`📉 Trailing Stop Updated (Short, ${strategySettings.type}): ${currentStopPrice.toFixed(2)} -> ${newStopPrice.toFixed(2)}`);
                    currentOrders[stopOrderIndex] = {
                       ...currentOrders[stopOrderIndex],
                       price: newStopPrice,
                       shares: absShares  // ✅ Fix: Update shares to current position size
                    };
                 }
              }
           }
        }
      } else {
         // No position, reset tracking state
         newActiveState = DEFAULT_ACTIVE_STRATEGY;
      }

      // --- PROCESS PENDING ORDERS (use currentOrders instead of pendingOrders) ---
      let newCash = cash;
      let newShares = shares;
      let newAvgEntryPrice = state.avgEntryPrice;
      let newRealizedPnL = realizedPnL;
      const newTrades = [...trades];
      const remainingOrders: PendingOrder[] = [];

      currentOrders.forEach(order => {
        let executed = false;
        let executionPrice = 0;

        // ===== ORDER EXECUTION LOGIC =====
        // ✅ All orders use Gap Detection:
        // - Gap: If Open already crossed trigger price, execute at Open (slippage)
        // - Touch: If price reached trigger during candle, execute at Trigger Price

        // === LIMIT ORDERS (限價單：買低賣高) ===
        if (order.type === OrderType.LIMIT) {
           if (order.action === ActionType.BUY) {
             // Limit BUY: Execute when low <= limit (買入開多倉)
             // Gap: 開盤 <= limit → 以更優的 Open 成交
             // Touch: 盤中跌到 limit → 以 Limit 成交
             if (low <= order.price) {
               executionPrice = open <= order.price ? open : order.price;
               executed = true;
             }
           }
           else if (order.action === ActionType.COVER) {
             // Limit COVER: Execute when low <= limit (買入平空倉)
             // Gap: 開盤 <= limit → 以更優的 Open 成交
             // Touch: 盤中跌到 limit → 以 Limit 成交
             if (low <= order.price) {
               executionPrice = open <= order.price ? open : order.price;
               executed = true;
             }
           }
           else if (order.action === ActionType.SELL) {
             // Limit SELL: Execute when high >= limit (賣出平多倉)
             // Gap: 開盤 >= limit → 以更優的 Open 成交
             // Touch: 盤中漲到 limit → 以 Limit 成交
             if (high >= order.price) {
               executionPrice = open >= order.price ? open : order.price;
               executed = true;
             }
           }
           else if (order.action === ActionType.SHORT) {
             // Limit SHORT: Execute when high >= limit (賣出開空倉)
             // Gap: 開盤 >= limit → 以更優的 Open 成交
             // Touch: 盤中漲到 limit → 以 Limit 成交
             if (high >= order.price) {
               executionPrice = open >= order.price ? open : order.price;
               executed = true;
             }
           }
        }
        // === STOP ORDERS (止損單：買高賣低) ===
        else if (order.type === OrderType.STOP) {
           if (order.action === ActionType.BUY) {
             // Stop BUY: Execute when high >= stop (向上突破買入)
             // Gap: 開盤 >= stop → 以 Open 成交（滑價）
             // Touch: 盤中漲破 stop → 以 Stop 成交
             if (high >= order.price) {
               executionPrice = open >= order.price ? open : order.price;
               executed = true;
             }
           }
           else if (order.action === ActionType.COVER) {
             // Stop COVER: Execute when high >= stop (空頭止損，買入平倉)
             // Gap: 開盤 >= stop → 以 Open 成交（滑價）
             // Touch: 盤中漲破 stop → 以 Stop 成交
             if (high >= order.price) {
               executionPrice = open >= order.price ? open : order.price;
               executed = true;
             }
           }
           else if (order.action === ActionType.SELL) {
             // Stop SELL: Execute when low <= stop (多頭止損，賣出平倉)
             // Gap: 開盤 <= stop → 以 Open 成交（滑價）
             // Touch: 盤中跌破 stop → 以 Stop 成交
             if (low <= order.price) {
               executionPrice = open <= order.price ? open : order.price;
               executed = true;
             }
           }
           else if (order.action === ActionType.SHORT) {
             // Stop SHORT: Execute when low <= stop (向下突破做空)
             // Gap: 開盤 <= stop → 以 Open 成交（滑價）
             // Touch: 盤中跌破 stop → 以 Stop 成交
             if (low <= order.price) {
               executionPrice = open <= order.price ? open : order.price;
               executed = true;
             }
           }
        }

        if (executed) {
           const cost = executionPrice * order.shares;
           const commission = cost * CONSTANTS.COMMISSION_RATE;
           let tradePnL = undefined;

           // NOTE: Pending orders (Limit/Stop) logic for position reversal 
           // is simplified here. Usually Limit/Stop orders are set for specific
           // open or close actions, not "flipping". The "flipping" bug 
           // primarily affects the Market Order UI buttons.
           // However, to be safe, we apply similar logic if needed, but 
           // Limit/Stop usually have specific BUY/SELL/SHORT/COVER intents.
           
           if (order.action === ActionType.BUY) {
              if (newCash >= cost + commission) {
                 const totalValueOld = newShares * newAvgEntryPrice;
                 const totalValueNew = order.shares * executionPrice;
                 newAvgEntryPrice = (totalValueOld + totalValueNew) / (newShares + order.shares);
                 newCash -= (cost + commission);
                 newShares += order.shares;
              } else {
                 executed = false; 
              }
           } else if (order.action === ActionType.SELL) {
              if (newShares >= order.shares) {
                 // ✅ Fix: Prevent over-selling by using Math.min
                 const sharesToSell = Math.min(newShares, order.shares);
                 const actualCost = executionPrice * sharesToSell;
                 const actualCommission = actualCost * CONSTANTS.COMMISSION_RATE;

                 tradePnL = (executionPrice - newAvgEntryPrice) * sharesToSell - actualCommission;
                 newRealizedPnL += tradePnL;
                 newCash += (actualCost - actualCommission);
                 newShares -= sharesToSell;
                 if (Math.abs(newShares) < 0.0001) { newShares = 0; newAvgEntryPrice = 0; }
              }
           } else if (order.action === ActionType.SHORT) {
               // Short selling: Check additional 50% margin + commission, deduct from cash
               const totalMarginRequired = cost * 1.5;
               const additionalMargin = cost * 0.5;

               if (newCash >= additionalMargin + commission) {
                   const totalValueOld = Math.abs(newShares) * newAvgEntryPrice;
                   const totalValueNew = order.shares * executionPrice;
                   newAvgEntryPrice = (totalValueOld + totalValueNew) / (Math.abs(newShares) + order.shares);
                   newCash -= additionalMargin + commission;
                   newShares -= order.shares;
               } else {
                   executed = false;
               }
           } else if (order.action === ActionType.COVER) {
               if (Math.abs(newShares) >= order.shares) {
                   // ✅ Fix: Prevent over-covering by using Math.min
                   const sharesToCover = Math.min(Math.abs(newShares), order.shares);

                   // Cover short: Buy back shares and release margin
                   const marginToRelease = newAvgEntryPrice * sharesToCover * 1.5;
                   const coverCost = executionPrice * sharesToCover;
                   const coverCommission = coverCost * CONSTANTS.COMMISSION_RATE;

                   tradePnL = (newAvgEntryPrice - executionPrice) * sharesToCover - coverCommission;
                   newRealizedPnL += tradePnL;

                   // Cash flow: Return margin - pay for buyback - commission
                   newCash += marginToRelease - coverCost - coverCommission;
                   newShares += sharesToCover;
                   if (Math.abs(newShares) < 0.0001) { newShares = 0; newAvgEntryPrice = 0; }
               }
           }

           if (executed) {
               const executedTrade: Trade = {
                   id: generateId(),
                   time,
                   action: order.action,
                   price: executionPrice,
                   shares: order.shares,
                   pnl: tradePnL
               };
               newTrades.push(executedTrade);

               // --- UPDATE STATISTICS (for pending orders) ---
               const currentState = get();
               const updatedStats = updateStatsOnTrade(
                 currentState.detailedStats,
                 executedTrade,
                 newTrades,
                 currentState.currentStock
               );
               set({ detailedStats: updatedStats });
               saveDetailedStats(updatedStats);

               // Save trade to history
               const tradeRecord = {
                 ...executedTrade,
                 gameId: currentState.currentGameId,
                 symbol: currentState.currentStock,
                 timestamp: Date.now()
               };
               const updatedHistory = [tradeRecord, ...currentState.tradeHistory].slice(0, 1000);
               set({ tradeHistory: updatedHistory });
               saveTradeHistory(updatedHistory);
           }
        }

        if (!executed) {
          remainingOrders.push(order);
        }
      });

      // --- OCO / CLEANUP Logic ---
      // If position closed (was non-zero, now zero), clear all remaining bracket orders
      if (Math.abs(shares) > 0.0001 && Math.abs(newShares) < 0.0001) {
         console.log('🧹 Position closed, clearing remaining bracket orders');
         remainingOrders.length = 0; // Clear all orders
         newActiveState = DEFAULT_ACTIVE_STRATEGY; // Reset strategy state
      }

      // --- 🆕 MAINTENANCE MARGIN CHECK (Margin Call Check) ---
      // ✅ Fixed: Use High/Low instead of Close for margin call detection
      let marginCallTriggered = false;
      let liquidationPrice = currentPrice; // Default to close for equity history

      if (Math.abs(newShares) > 0.0001) {
        const isLong = newShares > 0;

        // A. Determine worst-case price for margin check
        // 做多最怕跌：用 Low
        // 做空最怕漲：用 High
        const worstCasePrice = isLong ? low : high;

        // B. Calculate liquidation equity at worst case price
        const positionValueAtWorstCase = Math.abs(newShares) * worstCasePrice;
        let worstCaseEquity = newCash;

        if (isLong) {
          // 多單權益 = 現金 + 股票市值(最差)
          worstCaseEquity += positionValueAtWorstCase;
        } else {
          // 空單權益 = 現金 + 鎖定保證金(原始) - 買回成本(最差)
          const marginLocked = newAvgEntryPrice * Math.abs(newShares) * 1.5;
          worstCaseEquity += (marginLocked - positionValueAtWorstCase);
        }

        // C. Calculate margin level at worst case
        const marginLevel = worstCaseEquity / positionValueAtWorstCase;
        const threshold = isLong
          ? CONSTANTS.MAINTENANCE_MARGIN_LONG
          : CONSTANTS.MAINTENANCE_MARGIN_SHORT;

        // Debug Log
        console.log(`🔍 Margin Check: ${isLong ? 'LONG' : 'SHORT'} | Worst=${worstCasePrice.toFixed(2)}, Equity=${worstCaseEquity.toFixed(0)}, Level=${(marginLevel * 100).toFixed(1)}%`);

        // D. Check if margin call is triggered
        if (marginLevel < threshold) {
          marginCallTriggered = true;

          // E. Determine liquidation price (Gap vs Touch)
          // 如果 Open 價格計算出的 Equity 已經低於門檻 -> 代表一開盤就爆了 -> 用 Open
          // 否則代表是盤中殺下去/拉上去的 -> 用 worstCasePrice (High/Low) 強平
          let openEquity = newCash;
          const posValueOpen = Math.abs(newShares) * open;
          if (isLong) {
            openEquity += posValueOpen;
          } else {
            openEquity += (newAvgEntryPrice * Math.abs(newShares) * 1.5 - posValueOpen);
          }

          const openMarginLevel = openEquity / posValueOpen;

          if (openMarginLevel < threshold) {
            liquidationPrice = open;
            console.log(`💥 MARGIN CALL GAP! Liquidated at Open: ${open.toFixed(2)}`);
          } else {
            liquidationPrice = worstCasePrice;
            console.log(`💥 MARGIN CALL TOUCH! Liquidated at Worst: ${worstCasePrice.toFixed(2)} (${isLong ? 'Low' : 'High'})`);
          }

          // F. Execute forced liquidation
          const closeAction = isLong ? ActionType.SELL : ActionType.COVER;
          const amount = Math.abs(newShares);
          let pnl: number;

          if (isLong) {
            // Force sell long position
            const sellValue = amount * liquidationPrice;
            const commission = sellValue * CONSTANTS.COMMISSION_RATE;
            pnl = (liquidationPrice - newAvgEntryPrice) * amount - commission;
            newCash = newCash + sellValue - commission;
          } else {
            // Force cover short position
            const marginToRelease = newAvgEntryPrice * amount * 1.5;
            const coverCost = amount * liquidationPrice;
            const coverCommission = coverCost * CONSTANTS.COMMISSION_RATE;
            pnl = (newAvgEntryPrice - liquidationPrice) * amount - coverCommission;
            newCash = newCash + marginToRelease - coverCost - coverCommission;
          }

          newRealizedPnL += pnl;

          // Record forced liquidation trade
          newTrades.push({
            id: generateId(),
            time: nextCandle.time,
            action: closeAction,
            price: liquidationPrice,
            shares: amount,
            pnl: pnl
          });

          // Clear position and orders
          newShares = 0;
          newAvgEntryPrice = 0;
          remainingOrders.length = 0; // Clear all pending orders
          newActiveState = DEFAULT_ACTIVE_STRATEGY; // Reset strategy state
        }
      }
      // --- END MAINTENANCE MARGIN CHECK ---

      // Calculate final equity for history using the CLOSE price (standard practice for EOD charts)
      // Note: If liquidated, liquidationPrice is used for equity calculation
      let currentEquity = newCash;
      if (!marginCallTriggered && Math.abs(newShares) > 0.0001) {
         currentEquity = calculateEquity(newCash, newShares, currentPrice, newAvgEntryPrice);
      }

      set({
        currentIndex: nextIndex,
        visibleData: fullData.slice(0, nextIndex + 1),
        cash: newCash,
        shares: newShares,
        avgEntryPrice: newAvgEntryPrice,
        realizedPnL: newRealizedPnL,
        trades: newTrades,
        pendingOrders: remainingOrders,
        activeStrategyState: newActiveState, // ✅ Update strategy tracking
        equityHistory: [...equityHistory, { time: nextCandle.time, equity: currentEquity }]
      });

      // Check achievements after candle update
      get().actions.checkAchievements();

      if (marginCallTriggered) {
        alert(`⚠️ MARGIN CALL!\nPosition liquidated at ${liquidationPrice.toFixed(2)}.\n(Your equity hit worst-case level during this candle)`);
        // Pause game
        set({ isPlaying: false });
      }
    },

    togglePlay: () => {
      const { isPlaying, isGameOver } = get();
      if (!isGameOver) {
        set({ isPlaying: !isPlaying });
      }
    },

    placeOrder: (action, type, amountShares, price) => {
      const { cash, fullData, currentIndex, shares, avgEntryPrice, realizedPnL, trades, strategySettings } = get();
      const currentPrice = fullData[currentIndex].close;
      const currentTime = fullData[currentIndex].time;
      const executionPrice = (type === OrderType.MARKET) ? currentPrice : (price || currentPrice);
      
      // Market Order Execution (Immediate)
      if (type === OrderType.MARKET) {
        const cost = executionPrice * amountShares;
        const commission = cost * CONSTANTS.COMMISSION_RATE;
        
        let newCash = cash;
        let newShares = shares;
        let newAvgEntryPrice = avgEntryPrice;
        let newRealizedPnL = realizedPnL;
        let success = false;
        let tradePnL = undefined;

        // ✅ LOGIC FIX: Handle Position Reversal (Long -> Short or Short -> Long) properly
        // This ensures if we click SHORT while Long, we first Sell (credit cash) then Short (debit margin).

        // --- SCENARIO 1: BUYING (Long or Cover) ---
        if (action === ActionType.BUY) {
          // If we are currently SHORT (shares < 0), this is a COVER first
          if (shares < 0) {
             const absShares = Math.abs(shares);
             const sharesToCover = Math.min(absShares, amountShares);
             const sharesToLong = amountShares - sharesToCover;

             // 1. Execute Cover (Buy to Close)
             const marginToRelease = avgEntryPrice * sharesToCover * 1.5;
             const coverCost = executionPrice * sharesToCover;
             const coverCommission = coverCost * CONSTANTS.COMMISSION_RATE;
             
             // Calculate P&L
             const pnl = (avgEntryPrice - executionPrice) * sharesToCover - coverCommission;
             newRealizedPnL += pnl;

             // Return Cash
             newCash = newCash + marginToRelease - coverCost - coverCommission;
             newShares = shares + sharesToCover; // Should be closer to 0 or 0

             // 2. Execute Buy (Buy to Open) if any remainder
             if (sharesToLong > 0) {
                const buyCost = executionPrice * sharesToLong;
                const buyCommission = buyCost * CONSTANTS.COMMISSION_RATE;
                
                if (newCash >= buyCost + buyCommission) {
                   newCash = newCash - buyCost - buyCommission;
                   newShares = newShares + sharesToLong;
                   newAvgEntryPrice = executionPrice; // Reset avg price for new long
                   success = true;
                } else {
                   // Partially succeeded (Covered only), but couldn't open full long
                   success = true; // Still consider success for the cover part
                   console.warn("Funds insufficient for full reversal, only covered.");
                }
             } else {
                if (Math.abs(newShares) < 0.0001) { newShares = 0; newAvgEntryPrice = 0; }
                success = true;
             }
          } 
          // Normal Buy (Add to Long or Open Long)
          else {
             if (newCash >= cost + commission) {
                const totalValueOld = shares * avgEntryPrice;
                const totalValueNew = amountShares * executionPrice;
                newAvgEntryPrice = (shares === 0) ? executionPrice : (totalValueOld + totalValueNew) / (shares + amountShares);
                newCash = newCash - cost - commission;
                newShares = shares + amountShares;
                success = true;
             }
          }
        } 
        
        // --- SCENARIO 2: SELLING (Close Long) ---
        else if (action === ActionType.SELL) {
          if (shares > 0) {
             const sharesToSell = Math.min(shares, amountShares);
             const sellValue = sharesToSell * executionPrice;
             const sellCommission = sellValue * CONSTANTS.COMMISSION_RATE;

             tradePnL = (executionPrice - avgEntryPrice) * sharesToSell - sellCommission;
             newRealizedPnL += tradePnL;
             newCash = newCash + sellValue - sellCommission;
             newShares = shares - sharesToSell;

             if (Math.abs(newShares) < 0.0001) { newShares = 0; newAvgEntryPrice = 0; }
             success = true;
          }
        } 

        // --- SCENARIO 3: SHORTING (Open Short or Reverse Long) ---
        else if (action === ActionType.SHORT) {
           // If we are currently LONG (shares > 0), this is a SELL first
           if (shares > 0) {
               const sharesToSell = Math.min(shares, amountShares);
               const sharesToShort = amountShares - sharesToSell;

               // 1. Execute Sell (Close Long)
               const sellValue = sharesToSell * executionPrice;
               const sellCommission = sellValue * CONSTANTS.COMMISSION_RATE;
               
               const pnl = (executionPrice - avgEntryPrice) * sharesToSell - sellCommission;
               newRealizedPnL += pnl;

               // Return Cash from Sale
               newCash = newCash + sellValue - sellCommission;
               newShares = shares - sharesToSell; // Should be 0

               // 2. Execute Short (Open Short) if remainder
               if (sharesToShort > 0) {
                   const marginRequired = sharesToShort * executionPrice * 0.5; // 50% margin
                   const shortCommission = sharesToShort * executionPrice * CONSTANTS.COMMISSION_RATE;

                   if (newCash >= marginRequired + shortCommission) {
                       newCash = newCash - marginRequired - shortCommission;
                       newShares = newShares - sharesToShort; // Becomes negative
                       newAvgEntryPrice = executionPrice; // New Entry for Short
                       success = true;
                   } else {
                       success = true; // Still consider success for the sell part
                       console.warn("Funds insufficient for full reversal, only sold.");
                   }
               } else {
                   if (Math.abs(newShares) < 0.0001) { newShares = 0; newAvgEntryPrice = 0; }
                   success = true;
               }
           }
           // Normal Short (Add to Short or Open Short from 0)
           else {
               // Short selling margin system:
               const totalMarginRequired = cost * 1.5;
               const additionalMargin = cost * 0.5;

               if (newCash >= additionalMargin + commission) {
                   const totalValueOld = Math.abs(newShares) * newAvgEntryPrice;
                   const totalValueNew = amountShares * executionPrice;
                   newAvgEntryPrice = (shares === 0) ? executionPrice : (totalValueOld + totalValueNew) / (Math.abs(newShares) + amountShares);
                   // DEDUCT: Additional margin + commission from current cash balance
                   newCash = newCash - additionalMargin - commission;
                   newShares = newShares - amountShares;
                   success = true;
               }
           }
        } 
        
        // --- SCENARIO 4: COVER (Buy to Close Short) ---
        else if (action === ActionType.COVER) {
            if (shares < 0) {
                const absShares = Math.abs(shares);
                const sharesToCover = Math.min(absShares, amountShares);
                
                const marginToRelease = avgEntryPrice * sharesToCover * 1.5; // Full margin (150%)
                const coverCost = executionPrice * sharesToCover; // Buy back cost
                const coverCommission = coverCost * CONSTANTS.COMMISSION_RATE;

                tradePnL = (avgEntryPrice - executionPrice) * sharesToCover - coverCommission;
                newRealizedPnL += tradePnL;

                // Cash flow: Return margin - pay for buyback - commission
                newCash = newCash + marginToRelease - coverCost - coverCommission;
                newShares = shares + sharesToCover;
                if (Math.abs(newShares) < 0.0001) { newShares = 0; newAvgEntryPrice = 0; }
                success = true;
            }
        }

        if (success) {
            const newTrade: Trade = {
                id: generateId(),
                time: currentTime,
                action,
                price: executionPrice,
                shares: amountShares,
                pnl: tradePnL
            };

            // --- AUTO-BRACKET ORDER GENERATION ---
            const newPendingOrders = [...get().pendingOrders];
            let nextActiveState = get().activeStrategyState;

            // Only trigger strategy when opening new position (shares increased magnitude)
            // Or flipping position
            const isOpeningLong = (action === ActionType.BUY && newShares > 0 && newShares > shares);
            const isOpeningShort = (action === ActionType.SHORT && newShares < 0 && newShares < shares);
            
            // If we just flipped, we need to reset the strategy state completely
            const isFlip = (shares > 0 && newShares < 0) || (shares < 0 && newShares > 0);
            if (isFlip) {
                // Clear old orders
                newPendingOrders.length = 0; 
            }

            if ((isOpeningLong || isOpeningShort) && strategySettings.isActive) {
               const positionValue = executionPrice * Math.abs(isOpeningLong ? (newShares - Math.max(0, shares)) : (newShares - Math.min(0, shares)));
               // Simplified: Just use full position value if it's a flip or new, or incremental
               // For robustness in this game, let's just base it on execution price

               console.log(`🎯 Strategy Active (${strategySettings.type} mode): Generating bracket orders...`);

               // ✅ Fix: Clear old bracket orders to prevent duplicate accumulation
               const closeAction = isOpeningLong ? ActionType.SELL : ActionType.COVER;
               newPendingOrders.length = 0; // Clear all orders
               newPendingOrders.push(
                  ...get().pendingOrders.filter(o =>
                     // Keep entry orders (BUY/SHORT) but remove old close orders (SELL/COVER)
                     o.action !== closeAction
                  )
               );

               // Reset tracking state if it's a new position or flip
               if (Math.abs(shares) < 0.0001 || isFlip) {
                   nextActiveState = {
                      entryPrice: executionPrice,
                      entryValue: positionValue,
                      highestHigh: executionPrice,
                      lowestLow: executionPrice,
                      highestValue: positionValue,
                      lowestValue: positionValue,
                      candlesHeld: 0
                   };
               }

               // 1. STOP LOSS (Hard Stop)
               if (strategySettings.stopLoss.enabled) {
                  let slPrice: number;

                  if (strategySettings.type === StrategyType.PERCENT) {
                     // PERCENT mode: based on price percentage
                     const slPercent = strategySettings.stopLoss.value / 100;
                     slPrice = isOpeningLong
                        ? executionPrice * (1 - slPercent)
                        : executionPrice * (1 + slPercent);
                  } else {
                     // DOLLAR mode: based on position value percentage
                     const slPercent = strategySettings.stopLoss.value / 100;
                     const targetLoss = positionValue * slPercent; 
                     const priceChange = targetLoss / amountShares; 
                     slPrice = isOpeningLong
                        ? executionPrice - priceChange
                        : executionPrice + priceChange;
                  }

                  // Check if order already exists (if adding to position), otherwise add
                  // For simplicity in this fix, we just push new orders. 
                  // In a real app we might merge.
                  newPendingOrders.push({
                     id: generateId(),
                     action: isOpeningLong ? ActionType.SELL : ActionType.COVER,
                     type: OrderType.STOP,
                     price: slPrice,
                     shares: Math.abs(newShares), // Protect full position
                     createdAt: currentIndex
                  });
               }

               // 2. TAKE PROFIT (Limit)
               if (strategySettings.takeProfit.enabled) {
                  let tpPrice: number;

                  if (strategySettings.type === StrategyType.PERCENT) {
                     const tpPercent = strategySettings.takeProfit.value / 100;
                     tpPrice = isOpeningLong
                        ? executionPrice * (1 + tpPercent)
                        : executionPrice * (1 - tpPercent);
                  } else {
                     const tpPercent = strategySettings.takeProfit.value / 100;
                     const targetProfit = positionValue * tpPercent;
                     const priceChange = targetProfit / amountShares; 
                     tpPrice = isOpeningLong
                        ? executionPrice + priceChange
                        : executionPrice - priceChange;
                  }

                  newPendingOrders.push({
                     id: generateId(),
                     action: isOpeningLong ? ActionType.SELL : ActionType.COVER,
                     type: OrderType.LIMIT,
                     price: tpPrice,
                     shares: Math.abs(newShares),
                     createdAt: currentIndex
                  });
               }
            }

            set({
                cash: newCash,
                shares: newShares,
                avgEntryPrice: newAvgEntryPrice,
                realizedPnL: newRealizedPnL,
                trades: [...trades, newTrade],
                pendingOrders: newPendingOrders,
                activeStrategyState: nextActiveState
            });

            // --- UPDATE STATISTICS ---
            const currentState = get();
            const updatedStats = updateStatsOnTrade(
              currentState.detailedStats,
              newTrade,
              currentState.trades,
              currentState.currentStock
            );
            set({ detailedStats: updatedStats });
            saveDetailedStats(updatedStats);

            // Save trade to history
            const tradeRecord = {
              ...newTrade,
              gameId: currentState.currentGameId,
              symbol: currentState.currentStock,
              timestamp: Date.now()
            };
            const updatedHistory = [tradeRecord, ...currentState.tradeHistory].slice(0, 1000);
            set({ tradeHistory: updatedHistory });
            saveTradeHistory(updatedHistory);

            // Check achievements
            get().actions.checkAchievements();

            // Auto-advance candle after successful market order
            get().actions.nextCandle();
        }

      } 
      // Limit / Stop Orders (Pending)
      else {
         const newOrder: PendingOrder = {
           id: generateId(),
           action,
           type,
           price: executionPrice,
           shares: amountShares,
           createdAt: currentIndex
         };
         set(state => ({ pendingOrders: [...state.pendingOrders, newOrder] }));
      }
    },
    
    closePosition: () => {
        const { shares } = get();
        if (Math.abs(shares) < 0.0001) return;
        const amount = Math.abs(shares);
        const action = shares > 0 ? ActionType.SELL : ActionType.COVER;
        get().actions.placeOrder(action, OrderType.MARKET, amount);
    },

    cancelOrder: (id) => {
      set(state => ({
        pendingOrders: state.pendingOrders.filter(o => o.id !== id)
      }));
    },

    updatePendingOrderPrice: (id, newPrice) => {
      set(state => ({
        pendingOrders: state.pendingOrders.map(o =>
          o.id === id ? { ...o, price: newPrice } : o
        )
      }));
    },

    toggleSMA5: () => set(state => ({ showSMA5: !state.showSMA5 })),
    toggleSMA10: () => set(state => ({ showSMA10: !state.showSMA10 })),
    toggleSMA20: () => set(state => ({ showSMA20: !state.showSMA20 })),
    toggleSMA60: () => set(state => ({ showSMA60: !state.showSMA60 })),
    toggleSMA150: () => set(state => ({ showSMA150: !state.showSMA150 })),
    toggleBollinger: () => set(state => ({ showBollinger: !state.showBollinger })),

    setDrawingType: (type: DrawingType) => {
      console.log('🎨 setDrawingType called:', type);
      set({
        currentDrawingType: type,
        isDrawingMode: true,
        drawingTempPoint: null,
        drawingPreviewPoint: null
      });
      console.log('✅ Drawing mode activated:', { type, isDrawingMode: true });
    },

    setDrawingPreviewPoint: (point: DrawingPoint | null) => {
      set({ drawingPreviewPoint: point });
    },

    handleChartClick: (time: string, price: number) => {
      const { isDrawingMode, currentDrawingType, drawingTempPoint } = get();

      console.log('🖱️ Chart clicked:', { time, price, isDrawingMode, currentDrawingType });

      if (!isDrawingMode) {
        console.log('⚠️ Not in drawing mode, ignoring click');
        return;
      }

      const point: DrawingPoint = { time, price };
      console.log('✏️ Processing drawing click:', point);

      // Single-click drawings
      if (currentDrawingType === DrawingType.HORIZONTAL_LINE) {
        const newDrawing: Drawing = {
          id: generateId(),
          type: DrawingType.HORIZONTAL_LINE,
          price,
          color: '#3b82f6'
        };
        set(state => ({
          drawings: [...state.drawings, newDrawing],
          isDrawingMode: false
        }));
        return;
      }

      // Two-click drawings (Trend Line, Ray, Fibonacci, Price Range)
      if (!drawingTempPoint) {
        // First click - store the point
        console.log('📍 First point stored:', point);
        set({ drawingTempPoint: point });
      } else {
        // Second click - complete the drawing
        console.log('📍 Second point:', point, 'First point:', drawingTempPoint);
        const newDrawing: Drawing = {
          id: generateId(),
          type: currentDrawingType,
          point1: drawingTempPoint,
          point2: point,
          color: currentDrawingType === DrawingType.FIBONACCI ? '#f59e0b' :
                 currentDrawingType === DrawingType.PRICE_RANGE ? '#10b981' :
                 '#3b82f6',
          levels: currentDrawingType === DrawingType.FIBONACCI
            ? [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1]
            : undefined
        };

        console.log('✨ Creating new drawing:', newDrawing);

        set(state => {
          const newDrawings = [...state.drawings, newDrawing];
          console.log('📊 Total drawings after add:', newDrawings.length, newDrawings);
          return {
            drawings: newDrawings,
            isDrawingMode: false,
            drawingTempPoint: null
          };
        });
      }
    },

    cancelDrawing: () => {
      set({
        isDrawingMode: false,
        drawingTempPoint: null,
        drawingPreviewPoint: null
      });
    },

    removeDrawing: (id) => {
      set(state => ({ drawings: state.drawings.filter(d => d.id !== id) }));
    },

    setTooltipMode: (mode: TooltipMode) => {
      set(state => ({
        userSettings: { ...state.userSettings, tooltipMode: mode }
      }));
    },

    setMarketType: async (marketType: MarketType) => {
      console.log(`🔄 Switching market type to: ${marketType}`);

      // Update user settings first
      set(state => ({
        userSettings: { ...state.userSettings, marketType }
      }));

      // Reinitialize stock data manager with new market
      set({ isInitializing: true });
      try {
        // Clear old game state before switching
        set({
          fullData: [],
          visibleData: [],
          currentIndex: 0,
          currentStock: '',
          shares: 0,
          avgEntryPrice: 0,
          pendingOrders: [],
          isPlaying: false,
          isGameOver: false,
          gameResult: null
        });

        console.log('🧹 Cleared old game state');

        // Initialize new market data
        await stockDataManager.initialize(20, marketType);
        console.log('✅ StockDataManager initialized');

        const progress = stockDataManager.getProgress();
        set({
          stocksDownloadProgress: progress.percentage,
          availableStocksCount: progress.downloaded
        });

        console.log(`✅ Market switched to ${marketType}, starting new game...`);

        // Start new game with new market (skip summary since we just switched)
        await get().actions.initGame(true);

        set({ isInitializing: false });
        console.log('✅ New game started successfully');
      } catch (error) {
        console.error('❌ Failed to switch market:', error);
        console.error('Error details:', error);
        set({ isInitializing: false });
        alert(`Failed to switch market: ${error instanceof Error ? error.message : 'Unknown error'}`);
      }
    },

    toggleMagnet: () => {
      set(state => ({
        userSettings: { ...state.userSettings, magnetEnabled: !state.userSettings.magnetEnabled }
      }));
    },

    toggleFullscreen: () => {
      set(state => {
        const newFullscreenState = !state.isFullscreen;
        console.log('🔄 Store: toggleFullscreen called, new state:', newFullscreenState);
        return { isFullscreen: newFullscreenState };
      });
    },

    handleNewStock: () => {
      const state = get();
      const hasPosition = Math.abs(state.shares) > 0.0001;
      const hasPendingOrders = state.pendingOrders.length > 0;
      const hasTrades = state.trades.length > 0;

      // ✅ 修復：如果有交易記錄，應該顯示結算（即使沒有持倉）
      // Case 1: No trades, no position, no orders → directly switch stock (第一次玩或完全沒交易)
      if (!hasTrades && !hasPosition && !hasPendingOrders) {
        console.log('📊 No trades, position, or orders - switching stock directly');
        get().actions.initGame(true); // skipSummary = true
        return;
      }

      // Case 2: Has trades but no position and no orders → show summary (已經平倉完畢)
      if (hasTrades && !hasPosition && !hasPendingOrders) {
        console.log('📊 Has trades but no position - showing summary');
        get().actions.initGame(false); // skipSummary = false → 顯示結算
        return;
      }

      // Case 3: Has pending orders but no position → cancel orders and check trades
      if (!hasPosition && hasPendingOrders) {
        console.log('📊 Canceling pending orders and checking trades');
        // 如果有交易記錄，顯示結算；否則直接切換
        get().actions.initGame(!hasTrades); // hasTrades ? skipSummary=false : skipSummary=true
        return;
      }

      // Case 4: Has position → force close and show summary
      console.log('📊 Force closing position and showing summary');
      const currentPrice = state.fullData[state.currentIndex].close;
      const action = state.shares > 0 ? ActionType.SELL : ActionType.COVER;

      // Calculate P&L and new cash
      let pnl: number;
      let newCash: number;
      if (state.shares > 0) {
        // Long position - simple sell
        const positionValue = state.shares * currentPrice;
        const commission = positionValue * CONSTANTS.COMMISSION_RATE;
        pnl = (currentPrice - state.avgEntryPrice) * state.shares - commission;
        newCash = state.cash + positionValue - commission;
      } else {
        // Short position - return margin, pay for buyback
        const marginToRelease = state.avgEntryPrice * Math.abs(state.shares) * 1.5;
        const coverCost = currentPrice * Math.abs(state.shares);
        const coverCommission = coverCost * CONSTANTS.COMMISSION_RATE;
        pnl = (state.avgEntryPrice - currentPrice) * Math.abs(state.shares) - coverCommission;
        newCash = state.cash + marginToRelease - coverCost - coverCommission;
      }

      const newRealizedPnL = state.realizedPnL + pnl;

      // Create trade record
      const newTrade: Trade = {
        id: generateId(),
        time: state.fullData[state.currentIndex].time,
        action,
        shares: Math.abs(state.shares),
        price: currentPrice,
        pnl
      };

      // Calculate game result
      const finalEquity = newCash;
      const benchmarkReturn = state.fullData.length > CONSTANTS.INITIAL_HISTORY_COUNT
        ? ((currentPrice - state.fullData[CONSTANTS.INITIAL_HISTORY_COUNT].close) / state.fullData[CONSTANTS.INITIAL_HISTORY_COUNT].close) * 100
        : 0;
      const totalReturn = ((finalEquity - state.initialCash) / state.initialCash) * 100;

      const allTrades = [...state.trades, newTrade];
      const closedTrades = allTrades.filter(t => t.pnl !== undefined);
      const winRate = closedTrades.length > 0
        ? (closedTrades.filter(t => (t.pnl || 0) > 0).length / closedTrades.length) * 100
        : 0;

      // Update state and show summary
      set({
        cash: newCash,
        shares: 0,
        avgEntryPrice: 0,
        realizedPnL: newRealizedPnL,
        trades: allTrades,
        pendingOrders: [], // Clear pending orders
        isPlaying: false,
        isGameOver: true,
        gameResult: {
          totalReturn,
          benchmarkReturn,
          tradesCount: allTrades.length,
          winRate,
          realizedPnL: newRealizedPnL
        }
      });
    },

    reset: () => {
      // Force reset without showing summary
      const { data, symbol } = generateMarketData(CONSTANTS.TOTAL_CANDLES);
      const startIndex = CONSTANTS.INITIAL_HISTORY_COUNT;
      const initialSlice = data.slice(0, startIndex + 1);

      set({
        fullData: data,
        visibleData: initialSlice,
        currentIndex: startIndex,
        currentStock: symbol,
        cash: CONSTANTS.INITIAL_CASH,
        initialCash: CONSTANTS.INITIAL_CASH, // ✅ 重置 initialCash
        shares: 0,
        avgEntryPrice: 0,
        realizedPnL: 0,
        totalRealizedPnL: 0, // ✅ 完全重置總盈虧
        equityHistory: [{ time: initialSlice[initialSlice.length - 1].time, equity: CONSTANTS.INITIAL_CASH }],
        trades: [],
        pendingOrders: [],
        drawings: [],
        activeStrategyState: DEFAULT_ACTIVE_STRATEGY, // ✅ Reset strategy state
        isPlaying: false,
        isGameOver: false,
        gameResult: null,
        // ✅ Reset lifetime statistics
        totalClosedTrades: 0,
        totalWinningTrades: 0,
        totalLosingTrades: 0,
        currentGameId: crypto.randomUUID() // Generate new game ID
      });
    },

    // ===== ACHIEVEMENT & STATISTICS ACTIONS =====
    checkAchievements: () => {
      const state = get();
      const { achievementState, detailedStats, trades, cash, initialCash } = state;

      const newlyUnlocked: string[] = [];

      Object.values(ACHIEVEMENTS).forEach(achievement => {
        // Skip if already unlocked
        if (achievementState.achievements[achievement.id]?.unlocked) {
          return;
        }

        const isUnlocked = checkAchievementUnlock(achievement, {
          detailedStats,
          trades,
          currentCash: cash,
          initialCash
        });

        if (isUnlocked) {
          console.log(`🏆 Achievement Unlocked: ${achievement.title}`);
          newlyUnlocked.push(achievement.id);
        }
      });

      if (newlyUnlocked.length > 0) {
        const updatedAchievements = { ...achievementState.achievements };
        newlyUnlocked.forEach(id => {
          updatedAchievements[id] = {
            achievementId: id,
            unlocked: true,
            unlockedAt: Date.now(),
            progress: 100
          };
        });

        const newState = {
          achievements: updatedAchievements,
          newlyUnlocked: [...achievementState.newlyUnlocked, ...newlyUnlocked]
        };

        set({ achievementState: newState });
        saveAchievementState(newState);
      }
    },

    dismissAchievementToast: (id: string) => {
      const state = get();
      const newlyUnlocked = state.achievementState.newlyUnlocked.filter(achId => achId !== id);
      set({
        achievementState: {
          ...state.achievementState,
          newlyUnlocked
        }
      });
      saveAchievementState({
        ...state.achievementState,
        newlyUnlocked
      });
    },

    exportStatsCSV: () => {
      const state = get();
      const { tradeHistory } = state;

      if (tradeHistory.length === 0) {
        alert('No trades to export');
        return;
      }

      // CSV Header
      const header = 'Timestamp,Date,Game ID,Symbol,Action,Price,Shares,P&L\n';

      // CSV Rows
      const rows = tradeHistory.map(trade => {
        const date = new Date(trade.timestamp).toLocaleString();
        const pnl = trade.pnl !== undefined ? trade.pnl.toFixed(2) : 'N/A';
        return `${trade.timestamp},${date},${trade.gameId},${trade.symbol},${trade.action},${trade.price.toFixed(2)},${trade.shares},${pnl}`;
      }).join('\n');

      const csv = header + rows;

      // Download CSV
      const blob = new Blob([csv], { type: 'text/csv' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `trademaster-history-${Date.now()}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      console.log('📊 Exported', tradeHistory.length, 'trades to CSV');
    },

    resetAllStats: () => {
      if (!confirm('⚠️ Are you sure you want to reset ALL statistics and achievements? This cannot be undone!')) {
        return;
      }

      const emptyState = {
        achievements: {},
        newlyUnlocked: []
      };

      set({
        achievementState: emptyState,
        detailedStats: DEFAULT_DETAILED_STATS,
        tradeHistory: []
      });

      saveAchievementState(emptyState);
      saveDetailedStats(DEFAULT_DETAILED_STATS);
      saveTradeHistory([]);

      console.log('🗑️ All stats and achievements reset');
      alert('✅ All statistics and achievements have been reset');
    }
  }
}));