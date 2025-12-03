import {
  Achievement,
  AchievementCategory,
  AchievementCondition,
  DetailedStats
} from '../types';

// ========================================
// Achievement Definitions (20 Achievements)
// ========================================

export const ACHIEVEMENTS: Achievement[] = [
  // ========== BASIC (5) ==========
  {
    id: 'first_trade',
    name: 'First Steps',
    description: 'Complete your first trade',
    category: AchievementCategory.BASIC,
    icon: '🎯',
    condition: AchievementCondition.TOTAL_TRADES,
    threshold: 1
  },
  {
    id: 'first_win',
    name: 'Taste of Victory',
    description: 'Win your first profitable trade',
    category: AchievementCategory.BASIC,
    icon: '💰',
    condition: AchievementCondition.WINNING_TRADES,
    threshold: 1
  },
  {
    id: 'ten_trades',
    name: 'Getting Started',
    description: 'Complete 10 trades',
    category: AchievementCategory.BASIC,
    icon: '📈',
    condition: AchievementCondition.TOTAL_TRADES,
    threshold: 10
  },
  {
    id: 'first_short',
    name: 'Bear Mode',
    description: 'Complete your first short trade',
    category: AchievementCategory.BASIC,
    icon: '🐻',
    condition: AchievementCondition.SHORT_TRADES,
    threshold: 1
  },
  {
    id: 'first_game_win',
    name: 'Session Winner',
    description: 'Finish a game session with profit',
    category: AchievementCategory.BASIC,
    icon: '🏁',
    condition: AchievementCondition.GAMES_PLAYED,
    threshold: 1 // Special condition: must be winning game
  },

  // ========== ADVANCED (5) ==========
  {
    id: 'fifty_trades',
    name: 'Active Trader',
    description: 'Complete 50 trades',
    category: AchievementCategory.ADVANCED,
    icon: '📊',
    condition: AchievementCondition.TOTAL_TRADES,
    threshold: 50
  },
  {
    id: 'win_streak_3',
    name: 'Hot Streak',
    description: 'Win 3 trades in a row',
    category: AchievementCategory.ADVANCED,
    icon: '🔥',
    condition: AchievementCondition.WIN_STREAK,
    threshold: 3
  },
  {
    id: 'beat_market',
    name: 'Alpha Hunter',
    description: 'Beat the market benchmark',
    category: AchievementCategory.ADVANCED,
    icon: '🎯',
    condition: AchievementCondition.BEAT_MARKET,
    threshold: 1
  },
  {
    id: 'fifty_percent_win_rate',
    name: 'Balanced Trader',
    description: 'Maintain 50%+ win rate (min 20 trades)',
    category: AchievementCategory.ADVANCED,
    icon: '⚖️',
    condition: AchievementCondition.WIN_RATE,
    threshold: 50
  },
  {
    id: 'thousand_profit',
    name: 'Four Figures',
    description: 'Accumulate $1,000 in realized profits',
    category: AchievementCategory.ADVANCED,
    icon: '💵',
    condition: AchievementCondition.TOTAL_PROFIT,
    threshold: 1000
  },

  // ========== EXPERT (5) ==========
  {
    id: 'hundred_trades',
    name: 'Seasoned Trader',
    description: 'Complete 100 trades',
    category: AchievementCategory.EXPERT,
    icon: '🎓',
    condition: AchievementCondition.TOTAL_TRADES,
    threshold: 100
  },
  {
    id: 'win_streak_5',
    name: 'On Fire',
    description: 'Win 5 trades in a row',
    category: AchievementCategory.EXPERT,
    icon: '🔥',
    condition: AchievementCondition.WIN_STREAK,
    threshold: 5
  },
  {
    id: 'sixty_percent_win_rate',
    name: 'Edge Master',
    description: 'Maintain 60%+ win rate (min 30 trades)',
    category: AchievementCategory.EXPERT,
    icon: '⚡',
    condition: AchievementCondition.WIN_RATE,
    threshold: 60
  },
  {
    id: 'ten_k_profit',
    name: 'Five Figures',
    description: 'Accumulate $10,000 in realized profits',
    category: AchievementCategory.EXPERT,
    icon: '💎',
    condition: AchievementCondition.TOTAL_PROFIT,
    threshold: 10000
  },
  {
    id: 'profit_factor_2',
    name: 'Risk Manager',
    description: 'Achieve profit factor of 2.0+',
    category: AchievementCategory.EXPERT,
    icon: '🛡️',
    condition: AchievementCondition.PROFIT_FACTOR,
    threshold: 2.0
  },

  // ========== MASTER (5) ==========
  {
    id: 'five_hundred_trades',
    name: 'Trading Legend',
    description: 'Complete 500 trades',
    category: AchievementCategory.MASTER,
    icon: '👑',
    condition: AchievementCondition.TOTAL_TRADES,
    threshold: 500
  },
  {
    id: 'win_streak_10',
    name: 'Unstoppable',
    description: 'Win 10 trades in a row',
    category: AchievementCategory.MASTER,
    icon: '🚀',
    condition: AchievementCondition.WIN_STREAK,
    threshold: 10
  },
  {
    id: 'perfect_game',
    name: 'Flawless Victory',
    description: 'Complete a game with 100% win rate (min 5 trades)',
    category: AchievementCategory.MASTER,
    icon: '🏆',
    condition: AchievementCondition.NO_LOSS_GAME,
    threshold: 1,
    secret: true
  },
  {
    id: 'hundred_k_profit',
    name: 'Six Figures',
    description: 'Accumulate $100,000 in realized profits',
    category: AchievementCategory.MASTER,
    icon: '💰',
    condition: AchievementCondition.TOTAL_PROFIT,
    threshold: 100000
  },
  {
    id: 'seventy_percent_win_rate',
    name: 'Market Wizard',
    description: 'Maintain 70%+ win rate (min 50 trades)',
    category: AchievementCategory.MASTER,
    icon: '🧙',
    condition: AchievementCondition.WIN_RATE,
    threshold: 70,
    secret: true
  }
];

// ========================================
// Achievement Checking Logic
// ========================================

export function checkAchievementCondition(
  achievement: Achievement,
  stats: DetailedStats,
  currentGameStats?: {
    totalReturn: number;
    benchmarkReturn: number;
    tradesCount: number;
    winRate: number;
    realizedPnL: number;
  }
): boolean {
  const { condition, threshold } = achievement;

  switch (condition) {
    // Trade Counts
    case AchievementCondition.TOTAL_TRADES:
      return stats.totalClosedTrades >= threshold;

    case AchievementCondition.WINNING_TRADES:
      return stats.winningTrades >= threshold;

    case AchievementCondition.LOSING_TRADES:
      return stats.losingTrades >= threshold;

    case AchievementCondition.LONG_TRADES:
      return stats.longTrades >= threshold;

    case AchievementCondition.SHORT_TRADES:
      return stats.shortTrades >= threshold;

    // Streaks
    case AchievementCondition.WIN_STREAK:
      return stats.maxWinStreak >= threshold;

    case AchievementCondition.LOSE_STREAK:
      return stats.maxLoseStreak >= threshold;

    // Profit
    case AchievementCondition.TOTAL_PROFIT:
      return stats.totalRealizedPnL >= threshold;

    case AchievementCondition.SINGLE_TRADE_PROFIT:
      return stats.largestWin >= threshold;

    // Win Rate
    case AchievementCondition.WIN_RATE:
      // Require minimum trades for win rate achievements
      const minTrades = threshold >= 70 ? 50 : threshold >= 60 ? 30 : 20;
      return stats.totalClosedTrades >= minTrades && stats.winRate >= threshold;

    // Session Related
    case AchievementCondition.GAMES_PLAYED:
      // Special: requires at least one winning game
      return stats.gamesWon >= threshold;

    case AchievementCondition.BEAT_MARKET:
      return stats.gamesBeatMarket >= threshold;

    // Special Conditions
    case AchievementCondition.PROFIT_FACTOR:
      return stats.profitFactor >= threshold && stats.losingTrades > 0;

    case AchievementCondition.NO_LOSS_GAME:
      // Check current game for 100% win rate with min 5 trades
      if (!currentGameStats) return false;
      return currentGameStats.tradesCount >= 5 && currentGameStats.winRate === 100;

    case AchievementCondition.MAX_DRAWDOWN_SURVIVED:
      // Check if recovered from significant drawdown
      return stats.maxDrawdown >= threshold && stats.totalRealizedPnL > 0;

    default:
      return false;
  }
}

// ========================================
// Get Achievement by ID
// ========================================

export function getAchievementById(id: string): Achievement | undefined {
  return ACHIEVEMENTS.find(a => a.id === id);
}

// ========================================
// Get Achievements by Category
// ========================================

export function getAchievementsByCategory(category: AchievementCategory): Achievement[] {
  return ACHIEVEMENTS.filter(a => a.category === category);
}

// ========================================
// Calculate Progress for Achievement
// ========================================

export function calculateProgress(
  achievement: Achievement,
  stats: DetailedStats
): number {
  const { condition, threshold } = achievement;

  let current = 0;

  switch (condition) {
    case AchievementCondition.TOTAL_TRADES:
      current = stats.totalClosedTrades;
      break;
    case AchievementCondition.WINNING_TRADES:
      current = stats.winningTrades;
      break;
    case AchievementCondition.LOSING_TRADES:
      current = stats.losingTrades;
      break;
    case AchievementCondition.LONG_TRADES:
      current = stats.longTrades;
      break;
    case AchievementCondition.SHORT_TRADES:
      current = stats.shortTrades;
      break;
    case AchievementCondition.WIN_STREAK:
      current = stats.maxWinStreak;
      break;
    case AchievementCondition.LOSE_STREAK:
      current = stats.maxLoseStreak;
      break;
    case AchievementCondition.TOTAL_PROFIT:
      current = stats.totalRealizedPnL;
      break;
    case AchievementCondition.SINGLE_TRADE_PROFIT:
      current = stats.largestWin;
      break;
    case AchievementCondition.WIN_RATE:
      current = stats.winRate;
      break;
    case AchievementCondition.GAMES_PLAYED:
      current = stats.gamesWon;
      break;
    case AchievementCondition.BEAT_MARKET:
      current = stats.gamesBeatMarket;
      break;
    case AchievementCondition.PROFIT_FACTOR:
      current = stats.profitFactor;
      break;
    case AchievementCondition.NO_LOSS_GAME:
      current = 0; // Special handling
      break;
    case AchievementCondition.MAX_DRAWDOWN_SURVIVED:
      current = stats.maxDrawdown;
      break;
    default:
      current = 0;
  }

  return Math.min(current, threshold);
}
