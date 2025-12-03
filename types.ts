
export interface OhlcData {
  time: string; // YYYY-MM-DD
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export enum PositionType {
  LONG = 'LONG',
  SHORT = 'SHORT',
  NONE = 'NONE'
}

export enum OrderType {
  MARKET = 'MARKET',
  LIMIT = 'LIMIT',
  STOP = 'STOP'
}

export enum ActionType {
  BUY = 'BUY', // Buy to Open (Long)
  SELL = 'SELL', // Sell to Close (Long)
  SHORT = 'SHORT', // Sell to Open (Short)
  COVER = 'COVER' // Buy to Close (Short)
}

// Strategy Types
export enum StrategyType {
  PERCENT = 'PERCENT',  // Based on price percentage (e.g., 2% price movement)
  DOLLAR = 'DOLLAR'     // Based on position value percentage (e.g., $200 loss on $10k position = 2%)
}

export interface StrategySettings {
  isActive: boolean; // Strategy master switch
  type: StrategyType; // PERCENT or DOLLAR calculation mode
  stopLoss: {
    enabled: boolean;
    value: number; // Percentage (interpretation depends on 'type')
  };
  takeProfit: {
    enabled: boolean;
    value: number; // Percentage (interpretation depends on 'type')
  };
  trailingStop: {
    enabled: boolean;
    value: number; // Trailing percentage (interpretation depends on 'type')
  };
  timeExit: {
    enabled: boolean;
    candles: number; // Exit after N candles (e.g., 5)
  };
}

// Runtime strategy state for tracking positions
export interface ActiveStrategyState {
  entryPrice: number;
  entryValue: number;  // Position value at entry (price * shares) - for DOLLAR mode
  highestHigh: number; // For long positions: track highest price
  lowestLow: number;   // For short positions: track lowest price
  highestValue: number; // For long positions: track highest position value (DOLLAR mode)
  lowestValue: number;  // For short positions: track lowest position value (DOLLAR mode)
  candlesHeld: number; // Time in position
}

export interface PendingOrder {
  id: string;
  action: ActionType;
  type: OrderType;
  price: number; // Limit or Stop price
  shares: number;
  createdAt: number; // Timestamp/Index
}

export interface Trade {
  id: string;
  time: string;
  action: ActionType;
  price: number;
  shares: number;
  pnl?: number; // Realized P&L for closing trades
}

export enum DrawingType {
  HORIZONTAL_LINE = 'HORIZONTAL_LINE',
  TREND_LINE = 'TREND_LINE', // 線段
  RAY = 'RAY', // 射線
  FIBONACCI = 'FIBONACCI', // 黃金分割線
  PRICE_RANGE = 'PRICE_RANGE' // 空間計算
}

export interface DrawingPoint {
  time: string;
  price: number;
}

export interface Drawing {
  id: string;
  type: DrawingType;
  color: string;
  // For horizontal line
  price?: number;
  // For trend line, ray, fibonacci, price range
  point1?: DrawingPoint;
  point2?: DrawingPoint;
  // For fibonacci
  levels?: number[]; // [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1]
}

export enum MarketType {
  US_STOCK = 'US_STOCK',       // 美股
  TW_STOCK = 'TW_STOCK',       // 台股
  CRYPTO = 'CRYPTO',           // 加密貨幣
  RANDOM = 'RANDOM'            // 隨機
}

export enum TooltipMode {
  COMPACT = 'COMPACT', // 方案1: 單行顯示
  TERMINAL = 'TERMINAL', // 方案3: 交易終端型
  OFF = 'OFF' // 關閉
}

export interface UserSettings {
  tooltipMode: TooltipMode;
  magnetEnabled: boolean; // Snap to OHLC prices when drawing
  magnetThreshold: number; // Distance in pixels to trigger snap
  marketType: MarketType; // Selected market type
}

export interface GameState {
  // Data
  fullData: OhlcData[];
  visibleData: OhlcData[];
  currentIndex: number;
  currentStock: string; // Stock symbol (e.g., "AAPL")
  
  // Economics
  cash: number;
  initialCash: number;
  shares: number; // Positive for Long, Negative for Short
  avgEntryPrice: number;
  realizedPnL: number; // Current session Realized P&L (resets each game)
  totalRealizedPnL: number; // Total accumulated P&L across all games
  equityHistory: { time: string; equity: number }[];
  trades: Trade[]; // History of executed trades (current session only)

  // Lifetime Trading Statistics (across all sessions)
  totalClosedTrades: number; // Total number of closed trades (with P&L)
  totalWinningTrades: number; // Total number of profitable trades
  totalLosingTrades: number; // Total number of losing trades
  
  // Orders
  pendingOrders: PendingOrder[];

  // Strategy State
  strategySettings: StrategySettings;
  activeStrategyState: ActiveStrategyState;

  // Chart Tools State
  showSMA5: boolean;
  showSMA10: boolean;
  showSMA20: boolean;
  showSMA60: boolean;
  showSMA150: boolean;
  showBollinger: boolean;
  
  // Drawing Tools
  isDrawingMode: boolean;
  currentDrawingType: DrawingType;
  drawingTempPoint: DrawingPoint | null; // Temporary first point for two-point drawings
  drawingPreviewPoint: DrawingPoint | null; // Mouse hover point for preview
  drawings: Drawing[];

  // User Settings
  userSettings: UserSettings;

  // Game Status
  isPlaying: boolean;
  isGameOver: boolean;
  isFullscreen: boolean;
  gameResult: {
    totalReturn: number;
    benchmarkReturn: number;
    tradesCount: number;
    winRate: number;
    realizedPnL: number;
  } | null;

  // Lazy Loading Status
  isInitializing: boolean;
  stocksDownloadProgress: number; // 0-100
  availableStocksCount: number;

  // Actions
  actions: {
    initGame: (skipSummary?: boolean) => Promise<void>;
    nextCandle: () => void;
    togglePlay: () => void;
    
    // Trading Actions
    placeOrder: (action: ActionType, type: OrderType, shares: number, price?: number) => void;
    closePosition: () => void; // Quick Close
    cancelOrder: (id: string) => void;
    updatePendingOrderPrice: (id: string, newPrice: number) => void;
    
    // Tools
    toggleSMA5: () => void;
    toggleSMA10: () => void;
    toggleSMA20: () => void;
    toggleSMA60: () => void;
    toggleSMA150: () => void;
    toggleBollinger: () => void;
    
    // Drawing
    setDrawingType: (type: DrawingType) => void;
    handleChartClick: (time: string, price: number) => void;
    setDrawingPreviewPoint: (point: DrawingPoint | null) => void;
    removeDrawing: (id: string) => void;
    cancelDrawing: () => void;

    // Settings
    setTooltipMode: (mode: TooltipMode) => void;
    setMarketType: (type: MarketType) => void;
    toggleMagnet: () => void;
    toggleFullscreen: () => void;

    // New Stock Navigation
    handleNewStock: () => void;

    // Strategy Management
    setStrategySettings: (settings: Partial<StrategySettings>) => void;

    reset: () => void;
  };
}

export const CONSTANTS = {
  INITIAL_CASH: 100000,
  INITIAL_HISTORY_COUNT: 500, // Show 500 candles of history BEFORE game starts
  COMMISSION_RATE: 0.001, // 0.1% per trade
  TOTAL_CANDLES: 800, // Total candles (500 history + 300 playable)
  MAINTENANCE_MARGIN_LONG: 0.25,  // Long position maintenance margin 25%
  MAINTENANCE_MARGIN_SHORT: 0.30, // Short position maintenance margin 30%
};
