import { DetailedStats, Trade, TradeRecord } from '../types';

// ========================================
// Default Empty Stats
// ========================================

export const DEFAULT_DETAILED_STATS: DetailedStats = {
  // Basic Counts
  totalTrades: 0,
  totalClosedTrades: 0,
  winningTrades: 0,
  losingTrades: 0,
  breakEvenTrades: 0,

  // Session Counts
  gamesPlayed: 0,
  gamesWon: 0,
  gamesBeatMarket: 0,

  // Win/Loss Metrics
  winRate: 0,
  currentWinStreak: 0,
  currentLoseStreak: 0,
  maxWinStreak: 0,
  maxLoseStreak: 0,

  // Profit Metrics
  totalRealizedPnL: 0,
  grossProfit: 0,
  grossLoss: 0,
  averageWin: 0,
  averageLoss: 0,
  largestWin: 0,
  largestLoss: 0,
  profitFactor: 0,

  // Risk Metrics
  maxDrawdown: 0,
  maxDrawdownAmount: 0,

  // Position Type Stats
  longTrades: 0,
  shortTrades: 0,
  longWinningTrades: 0,
  shortWinningTrades: 0,
  longPnL: 0,
  shortPnL: 0,

  // Averages
  avgHoldingPeriod: 0,
  avgTradeSize: 0,

  // Time-based
  lastTradeTime: '',
  lastGameTime: ''
};

// ========================================
// Update Stats on Trade Close
// ========================================

export function updateStatsOnTrade(
  currentStats: DetailedStats,
  trade: Trade,
  positionType: 'LONG' | 'SHORT'
): DetailedStats {
  // Only update on closing trades (with P&L)
  if (trade.pnl === undefined) {
    return currentStats;
  }

  const stats = { ...currentStats };
  const pnl = trade.pnl;

  // Basic Counts
  stats.totalTrades++;
  stats.totalClosedTrades++;

  if (pnl > 0.01) {
    // Winning trade (ignore tiny rounding errors)
    stats.winningTrades++;
    stats.currentWinStreak++;
    stats.currentLoseStreak = 0;
    stats.maxWinStreak = Math.max(stats.maxWinStreak, stats.currentWinStreak);

    stats.grossProfit += pnl;
    stats.largestWin = Math.max(stats.largestWin, pnl);
  } else if (pnl < -0.01) {
    // Losing trade
    stats.losingTrades++;
    stats.currentLoseStreak++;
    stats.currentWinStreak = 0;
    stats.maxLoseStreak = Math.max(stats.maxLoseStreak, stats.currentLoseStreak);

    stats.grossLoss += Math.abs(pnl);
    stats.largestLoss = Math.min(stats.largestLoss, pnl);
  } else {
    // Break-even trade
    stats.breakEvenTrades++;
  }

  // Position Type Stats
  if (positionType === 'LONG') {
    stats.longTrades++;
    if (pnl > 0.01) stats.longWinningTrades++;
    stats.longPnL += pnl;
  } else {
    stats.shortTrades++;
    if (pnl > 0.01) stats.shortWinningTrades++;
    stats.shortPnL += pnl;
  }

  // Total P&L
  stats.totalRealizedPnL += pnl;

  // Recalculate Derived Metrics
  stats.winRate = stats.totalClosedTrades > 0
    ? (stats.winningTrades / stats.totalClosedTrades) * 100
    : 0;

  stats.averageWin = stats.winningTrades > 0
    ? stats.grossProfit / stats.winningTrades
    : 0;

  stats.averageLoss = stats.losingTrades > 0
    ? stats.grossLoss / stats.losingTrades
    : 0;

  stats.profitFactor = stats.grossLoss > 0
    ? stats.grossProfit / stats.grossLoss
    : stats.grossProfit > 0 ? Infinity : 0;

  // Time-based
  stats.lastTradeTime = trade.time;

  return stats;
}

// ========================================
// Update Stats on Game End
// ========================================

export function updateStatsOnGameEnd(
  currentStats: DetailedStats,
  gameResult: {
    totalReturn: number;
    benchmarkReturn: number;
    tradesCount: number;
    winRate: number;
    realizedPnL: number;
  },
  equityHistory: { time: string; equity: number }[]
): DetailedStats {
  const stats = { ...currentStats };

  // Session Counts
  stats.gamesPlayed++;

  if (gameResult.totalReturn > 0) {
    stats.gamesWon++;
  }

  if (gameResult.totalReturn > gameResult.benchmarkReturn) {
    stats.gamesBeatMarket++;
  }

  // Calculate Max Drawdown from equity history
  const drawdownResult = calculateMaxDrawdown(equityHistory);
  if (drawdownResult.percent > stats.maxDrawdown) {
    stats.maxDrawdown = drawdownResult.percent;
    stats.maxDrawdownAmount = drawdownResult.amount;
  }

  // Time-based
  const lastTime = equityHistory.length > 0
    ? equityHistory[equityHistory.length - 1].time
    : new Date().toISOString().split('T')[0];
  stats.lastGameTime = lastTime;

  return stats;
}

// ========================================
// Calculate Max Drawdown
// ========================================

export function calculateMaxDrawdown(equityHistory: { time: string; equity: number }[]): {
  percent: number;
  amount: number;
} {
  if (equityHistory.length === 0) {
    return { percent: 0, amount: 0 };
  }

  let maxEquity = equityHistory[0].equity;
  let maxDrawdownPercent = 0;
  let maxDrawdownAmount = 0;

  for (const point of equityHistory) {
    // Update peak equity
    if (point.equity > maxEquity) {
      maxEquity = point.equity;
    }

    // Calculate drawdown from peak
    const drawdown = maxEquity - point.equity;
    const drawdownPercent = maxEquity > 0 ? (drawdown / maxEquity) * 100 : 0;

    if (drawdownPercent > maxDrawdownPercent) {
      maxDrawdownPercent = drawdownPercent;
      maxDrawdownAmount = drawdown;
    }
  }

  return {
    percent: maxDrawdownPercent,
    amount: maxDrawdownAmount
  };
}

// ========================================
// Recalculate Stats from Trade History
// ========================================

export function recalculateFromHistory(tradeHistory: TradeRecord[]): DetailedStats {
  let stats = { ...DEFAULT_DETAILED_STATS };

  // Group trades by game session
  const gameIds = new Set(tradeHistory.map(t => t.gameId));
  stats.gamesPlayed = gameIds.size;

  // Process each trade
  for (const trade of tradeHistory) {
    if (trade.pnl !== undefined) {
      stats = updateStatsOnTrade(stats, trade, trade.positionType);
    }
  }

  // Calculate averages
  if (tradeHistory.length > 0) {
    const holdingPeriods = tradeHistory.filter(t => t.holdingPeriod !== undefined);
    if (holdingPeriods.length > 0) {
      const totalHoldingPeriod = holdingPeriods.reduce((sum, t) => sum + (t.holdingPeriod || 0), 0);
      stats.avgHoldingPeriod = totalHoldingPeriod / holdingPeriods.length;
    }

    const tradeSizes = tradeHistory.map(t => Math.abs(t.price * t.shares));
    if (tradeSizes.length > 0) {
      const totalTradeSize = tradeSizes.reduce((sum, size) => sum + size, 0);
      stats.avgTradeSize = totalTradeSize / tradeSizes.length;
    }
  }

  return stats;
}

// ========================================
// Utility Functions
// ========================================

export function formatStatsForDisplay(stats: DetailedStats): Record<string, string> {
  return {
    'Total Trades': stats.totalTrades.toString(),
    'Closed Trades': stats.totalClosedTrades.toString(),
    'Win Rate': `${stats.winRate.toFixed(1)}%`,
    'Max Win Streak': stats.maxWinStreak.toString(),
    'Max Lose Streak': stats.maxLoseStreak.toString(),
    'Total P&L': `$${stats.totalRealizedPnL.toFixed(2)}`,
    'Gross Profit': `$${stats.grossProfit.toFixed(2)}`,
    'Gross Loss': `$${stats.grossLoss.toFixed(2)}`,
    'Average Win': `$${stats.averageWin.toFixed(2)}`,
    'Average Loss': `$${stats.averageLoss.toFixed(2)}`,
    'Profit Factor': stats.profitFactor === Infinity ? '∞' : stats.profitFactor.toFixed(2),
    'Max Drawdown': `${stats.maxDrawdown.toFixed(2)}%`,
    'Games Played': stats.gamesPlayed.toString(),
    'Games Won': stats.gamesWon.toString(),
    'Beat Market': stats.gamesBeatMarket.toString()
  };
}
