
import { OhlcData } from '../types';
import { stockDataManager } from './stockDataManager';

// Legacy imports (kept for fallback)
// import stockDataJson from '../stock_data.json';
// const STOCK_DATABASE: Record<string, number[][]> = stockDataJson as any;
// const AVAILABLE_STOCKS = Object.keys(STOCK_DATABASE);

// Cache for pre-calculated volatility points
const VOLATILITY_CACHE: Record<string, number[]> = {};

// Helper to format date as YYYY-MM-DD
const formatDate = (date: Date): string => {
  return date.toISOString().split('T')[0];
};

/**
 * Calculate volatility for a data window (standard deviation of returns)
 */
const calculateVolatility = (data: number[][], startIdx: number, windowSize: number): number => {
  if (startIdx + windowSize >= data.length) return 0;

  const returns: number[] = [];
  for (let i = startIdx; i < startIdx + windowSize - 1; i++) {
    const currentClose = data[i][3];
    const nextClose = data[i + 1][3];
    returns.push((nextClose - currentClose) / currentClose);
  }

  const mean = returns.reduce((a, b) => a + b, 0) / returns.length;
  const squaredDiffs = returns.map(r => Math.pow(r - mean, 2));
  const variance = squaredDiffs.reduce((a, b) => a + b, 0) / squaredDiffs.length;
  return Math.sqrt(variance);
};

/**
 * Find high volatility starting points in the dataset
 * Returns indices where volatility is above average
 * Uses caching to avoid recalculating for the same stock
 */
const findHighVolatilityPoints = (symbol: string, data: number[][], minHistory: number, gameLength: number): number[] => {
  const volatilityWindow = 20; // Calculate volatility over 20 days
  const minDataRequired = minHistory + gameLength + volatilityWindow;

  if (data.length < minDataRequired) {
    return [minHistory]; // Fallback to simple start if not enough data
  }

  // Check cache first
  if (VOLATILITY_CACHE[symbol]) {
    console.log(`📦 Using cached volatility data for ${symbol}`);
    return VOLATILITY_CACHE[symbol];
  }

  console.log(`🔄 Calculating volatility for ${symbol}...`);
  const volatilities: { index: number; volatility: number }[] = [];

  // Calculate volatility for each potential starting point
  for (let i = minHistory; i <= data.length - gameLength - volatilityWindow; i += 5) {
    const vol = calculateVolatility(data, i, volatilityWindow);
    volatilities.push({ index: i, volatility: vol });
  }

  // Sort by volatility and take top 30%
  volatilities.sort((a, b) => b.volatility - a.volatility);
  const topCount = Math.max(3, Math.floor(volatilities.length * 0.3));

  const highVolPoints = volatilities.slice(0, topCount).map(v => v.index);

  // Cache the result
  VOLATILITY_CACHE[symbol] = highVolPoints;
  console.log(`✅ Cached ${highVolPoints.length} high volatility points for ${symbol}`);

  return highVolPoints;
};

/**
 * Generate market data from stock data manager (lazy loading)
 * Randomly selects a cached stock and a high-volatility starting point
 * Returns both the data and the stock symbol
 */
export const generateMarketData = (totalCandles: number): { data: OhlcData[]; symbol: string } => {
  // Get random stock from cache
  const { symbol: randomStock, data: rawData } = stockDataManager.getRandomStock();

  console.log(`🎲 Selected stock: ${randomStock} (${rawData.length} candles available)`);

  // Calculate how much data we can actually use
  const minHistory = 500; // Minimum history to show before game starts
  const maxGameLength = 300; // Maximum gameplay candles
  const totalNeeded = minHistory + maxGameLength; // 800 total

  // Make sure we have enough data
  if (rawData.length < totalNeeded) {
    console.warn(`⚠️ Not enough data for ${randomStock}, using all available`);
    const result = convertToOhlcData(rawData);
    console.log(`✅ Generated ${result.length} candles from real ${randomStock} data`);
    return { data: result, symbol: randomStock };
  }

  // Find high volatility points (only search in valid range)
  const maxStartIndex = rawData.length - maxGameLength; // Leave room for gameplay
  const highVolPoints = findHighVolatilityPoints(randomStock, rawData, minHistory, maxGameLength)
    .filter(idx => idx <= maxStartIndex);

  // Randomly select from high volatility points, or fallback to minHistory
  const startIndex = highVolPoints.length > 0
    ? highVolPoints[Math.floor(Math.random() * highVolPoints.length)]
    : minHistory;

  console.log(`📊 Starting from index ${startIndex} (high volatility region)`);

  // Extract the data slice: [startIndex - minHistory] to [startIndex + maxGameLength]
  const sliceStart = startIndex - minHistory;
  const sliceEnd = startIndex + maxGameLength;
  const dataSlice = rawData.slice(sliceStart, sliceEnd);

  const result = convertToOhlcData(dataSlice);
  console.log(`✅ Generated ${result.length} candles (${minHistory} history + ${result.length - minHistory} playable)`);

  return { data: result, symbol: randomStock };
};

/**
 * Convert raw number arrays to OhlcData format with dates
 */
const convertToOhlcData = (rawData: number[][]): OhlcData[] => {
  const result: OhlcData[] = [];
  let currentDate = new Date("2021-01-01");

  for (let i = 0; i < rawData.length; i++) {
    const raw = rawData[i];

    // Skip weekends
    while (currentDate.getDay() === 0 || currentDate.getDay() === 6) {
      currentDate.setDate(currentDate.getDate() + 1);
    }

    result.push({
      time: formatDate(currentDate),
      open: raw[0],
      high: raw[1],
      low: raw[2],
      close: raw[3],
      volume: raw[4],
    });

    // Move to next trading day
    currentDate.setDate(currentDate.getDate() + 1);
  }

  return result;
};

export const calculateEquity = (
  cash: number,
  shares: number,
  currentPrice: number,
  avgEntryPrice: number = 0
): number => {
  if (shares >= 0) {
    // Long position: straightforward
    return cash + (shares * currentPrice);
  } else {
    // Short position: Account for total locked margin (150%)
    // When we short:
    // - Cash is reduced by: 50% additional margin + commission
    // - Broker locks: 100% sell proceeds + 50% additional margin = 150% total
    // Equity = cash + total locked margin - current buyback cost
    // Simplified: cash + (avgEntryPrice * 1.5 - currentPrice) * |shares|
    const totalLockedMargin = Math.abs(shares) * avgEntryPrice * 1.5; // 150% margin
    const buybackCost = Math.abs(shares) * currentPrice;
    return cash + totalLockedMargin - buybackCost;
  }
};
