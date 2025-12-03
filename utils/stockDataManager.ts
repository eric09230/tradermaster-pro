/**
 * Stock Data Manager - Lazy Loading System with Multi-Market Support
 *
 * Features:
 * - Load manifest + initial random stocks on startup
 * - Background download remaining stocks
 * - Memory cache for fast access
 * - Progress tracking
 * - Multi-market support (US Stock, Taiwan Stock, Crypto, Random)
 */

import { MarketType } from '../types';

interface StockMetadata {
  sector: string;
  avgVolume: number;
  candleCount: number;
  volatility: number;
  fileSize: number;
  name?: string; // For display (Taiwan stocks and crypto)
}

interface Manifest {
  version: string;
  marketType?: string;
  totalStocks: number;
  stocks: Record<string, StockMetadata>;
  sectors: Record<string, string[]>;
}

export interface DownloadProgress {
  total: number;
  downloaded: number;
  percentage: number;
  isComplete: boolean;
}

type ProgressCallback = (progress: DownloadProgress) => void;

class StockDataManager {
  private manifest: Manifest | null = null;
  private cache: Map<string, number[][]> = new Map();
  private downloadQueue: Set<string> = new Set();
  private isBackgroundDownloading = false;
  private progressCallbacks: ProgressCallback[] = [];

  // Smart inventory management
  private usedStocks: Set<string> = new Set();
  private readonly MIN_STOCK_POOL = 5;  // Maintain at least 5 unused stocks
  private readonly REFILL_BATCH = 10;   // Refill 10 stocks at a time

  // Multi-market support
  private currentMarketType: MarketType = MarketType.US_STOCK;

  // Mixed market mode (for RANDOM market type)
  private mixedMarketManifests: Map<MarketType, Manifest> = new Map();
  private symbolMarketMap: Map<string, MarketType> = new Map(); // Track which market each symbol belongs to

  // ==================== 初始化流程 ====================

  /**
   * Initialize the manager with random initial stocks
   * @param initialCount Number of stocks to load initially (default: 5 for POC)
   * @param marketType Market type to initialize (default: US_STOCK)
   */
  async initialize(initialCount = 5, marketType: MarketType = MarketType.US_STOCK): Promise<string[]> {
    console.log(`🚀 StockDataManager: Initializing (Market: ${marketType})...`);
    const startTime = performance.now();

    // Set current market type
    this.currentMarketType = marketType;

    // Clear cache when switching markets
    this.cache.clear();
    this.usedStocks.clear();
    this.mixedMarketManifests.clear();
    this.symbolMarketMap.clear();

    // ✨ MIXED MARKET MODE (RANDOM) - Load from all three markets
    if (marketType === MarketType.RANDOM) {
      return await this.initializeMixedMarket(initialCount, startTime);
    }

    // 1. Load manifest (single market)
    try {
      this.manifest = await this.loadManifest(marketType);
      console.log(`✅ Loaded manifest: ${this.manifest.totalStocks} stocks available (${marketType})`);
    } catch (error) {
      console.error('❌ Failed to load manifest:', error);
      throw new Error('Failed to load stock manifest');
    }

    // 2. Select initial stocks (high volatility for better gameplay)
    const initialStocks = this.selectInitialStocks(initialCount);
    console.log(`📦 Selected initial stocks:`, initialStocks);

    // 3. Load initial stocks in parallel
    console.log(`⏳ Loading ${initialCount} initial stocks...`);
    await Promise.all(
      initialStocks.map(symbol => this.loadStock(symbol))
    );

    const loadTime = (performance.now() - startTime).toFixed(0);
    console.log(`✅ Initial stocks loaded in ${loadTime}ms`);
    console.log(`📊 Cache size: ${this.cache.size}/${this.manifest.totalStocks}`);

    // 4. Start smart inventory monitoring (refill when stock pool is low)
    setTimeout(() => this.watchInventoryAndRefill(), 2000);

    return initialStocks;
  }

  /**
   * Initialize mixed market mode - load stocks from all three markets
   * @param countPerMarket Number of stocks to load from each market
   * @param startTime Performance tracking start time
   */
  private async initializeMixedMarket(countPerMarket: number, startTime: number): Promise<string[]> {
    console.log(`🎲 Initializing MIXED MARKET mode: ${countPerMarket} stocks from each market`);

    const markets = [MarketType.US_STOCK, MarketType.TW_STOCK, MarketType.CRYPTO];
    const allSelectedStocks: string[] = [];

    // 1. Load all three manifests
    console.log(`📥 Loading manifests for all three markets...`);
    for (const market of markets) {
      try {
        const manifest = await this.loadManifest(market);
        this.mixedMarketManifests.set(market, manifest);
        console.log(`✅ ${market}: ${manifest.totalStocks} stocks available`);
      } catch (error) {
        console.error(`❌ Failed to load ${market} manifest:`, error);
        throw new Error(`Failed to load ${market} manifest`);
      }
    }

    // 2. Select stocks from each market
    for (const market of markets) {
      const manifest = this.mixedMarketManifests.get(market)!;
      const allSymbols = Object.keys(manifest.stocks);

      // Randomly select stocks from this market
      const selected = this.shuffleArray(allSymbols).slice(0, countPerMarket);

      // Track which market each symbol belongs to
      selected.forEach(symbol => {
        this.symbolMarketMap.set(symbol, market);
        allSelectedStocks.push(symbol);
      });

      console.log(`📦 Selected ${selected.length} stocks from ${market}`);
    }

    // 3. Load all selected stocks in parallel
    const totalStocks = allSelectedStocks.length;
    console.log(`⏳ Loading ${totalStocks} mixed stocks (${countPerMarket} × 3 markets)...`);

    await Promise.all(
      allSelectedStocks.map(symbol => this.loadStock(symbol))
    );

    const loadTime = (performance.now() - startTime).toFixed(0);
    console.log(`✅ Mixed market initialized in ${loadTime}ms`);
    console.log(`📊 Cache size: ${this.cache.size} (US: ${countPerMarket}, TW: ${countPerMarket}, Crypto: ${countPerMarket})`);

    // 4. Start smart inventory monitoring
    setTimeout(() => this.watchInventoryAndRefill(), 2000);

    return allSelectedStocks;
  }

  /**
   * Select initial stocks randomly from all available stocks
   * Note: High volatility comes from selecting volatile periods within each stock's history,
   * not from selecting high-volatility stocks themselves.
   */
  private selectInitialStocks(count: number): string[] {
    if (!this.manifest) {
      throw new Error('Manifest not loaded');
    }

    const allSymbols = Object.keys(this.manifest.stocks);

    // ✅ Completely random selection (every stock has equal chance)
    return this.shuffleArray(allSymbols).slice(0, count);
  }

  // ==================== 智能庫存監控系統 ====================

  /**
   * Smart inventory monitoring - refills stock pool when running low
   * Only downloads stocks as needed (on-demand loading)
   */
  private watchInventoryAndRefill() {
    console.log(`🔍 Smart inventory monitoring enabled (min pool: ${this.MIN_STOCK_POOL})`);
    // Note: Actual checking happens in getRandomStock() for immediate response
  }

  /**
   * Get count of unused (not yet played) stocks
   */
  private getUnusedStockCount(): number {
    const cached = Array.from(this.cache.keys());
    const unused = cached.filter(s => !this.usedStocks.has(s));
    return unused.length;
  }

  /**
   * Refill stock pool by downloading more stocks
   */
  private async refillStockPool(count: number) {
    if (this.isBackgroundDownloading) {
      return;
    }

    // ✨ MIXED MARKET MODE - Refill from all three markets
    if (this.currentMarketType === MarketType.RANDOM && this.mixedMarketManifests.size > 0) {
      return await this.refillMixedMarket(count);
    }

    // Single market mode
    if (!this.manifest) {
      return;
    }

    const allSymbols = Object.keys(this.manifest.stocks);
    const available = allSymbols.filter(s => !this.cache.has(s));

    if (available.length === 0) {
      console.log('✅ All stocks already cached, no need to refill');
      return;
    }

    this.isBackgroundDownloading = true;

    // Randomly select stocks to download
    const toLoad = this.shuffleArray(available).slice(0, Math.min(count, available.length));

    console.log(`⏳ Refilling stock pool: downloading ${toLoad.length} stocks...`);

    // Download in background (non-blocking)
    await Promise.allSettled(
      toLoad.map(symbol => this.loadStock(symbol, true))
    );

    this.isBackgroundDownloading = false;
    this.notifyProgress();

    console.log(`✅ Stock pool refilled (+${toLoad.length} stocks)`);
  }

  /**
   * Refill stock pool in mixed market mode - randomly select from all three markets
   */
  private async refillMixedMarket(count: number) {
    console.log(`🎲 Refilling mixed market pool: ${count} stocks...`);

    const markets = [MarketType.US_STOCK, MarketType.TW_STOCK, MarketType.CRYPTO];
    const toLoad: string[] = [];

    // Collect available stocks from all three markets
    const availableByMarket = new Map<MarketType, string[]>();

    for (const market of markets) {
      const manifest = this.mixedMarketManifests.get(market);
      if (!manifest) continue;

      const allSymbols = Object.keys(manifest.stocks);
      const available = allSymbols.filter(s => !this.cache.has(s));
      availableByMarket.set(market, available);
    }

    // Randomly distribute the count across three markets
    const countPerMarket = Math.ceil(count / 3);

    for (const market of markets) {
      const available = availableByMarket.get(market) || [];
      if (available.length === 0) {
        console.log(`⚠️ ${market}: No more stocks available to refill`);
        continue;
      }

      // Select random stocks from this market
      const selected = this.shuffleArray(available).slice(0, Math.min(countPerMarket, available.length));

      // Track which market each symbol belongs to
      selected.forEach(symbol => {
        this.symbolMarketMap.set(symbol, market);
        toLoad.push(symbol);
      });

      console.log(`📦 ${market}: Adding ${selected.length} stocks to refill queue`);
    }

    if (toLoad.length === 0) {
      console.log('✅ All stocks from all markets already cached');
      return;
    }

    this.isBackgroundDownloading = true;

    console.log(`⏳ Downloading ${toLoad.length} mixed stocks...`);

    // Download in background (non-blocking)
    await Promise.allSettled(
      toLoad.map(symbol => this.loadStock(symbol, true))
    );

    this.isBackgroundDownloading = false;
    this.notifyProgress();

    console.log(`✅ Mixed market pool refilled (+${toLoad.length} stocks)`);
  }

  /**
   * Mark a stock as used (called when player starts a game with this stock)
   */
  markAsUsed(symbol: string) {
    this.usedStocks.add(symbol);
  }

  // ==================== 股票加載 ====================

  /**
   * Load a single stock from server
   * @param symbol Stock symbol
   * @param isBackground Whether this is a background download
   */
  async loadStock(symbol: string, isBackground = false): Promise<number[][]> {
    // 1. Check cache
    if (this.cache.has(symbol)) {
      return this.cache.get(symbol)!;
    }

    // 2. Check if already downloading
    if (this.downloadQueue.has(symbol)) {
      return this.waitForDownload(symbol);
    }

    // 3. Start download
    this.downloadQueue.add(symbol);

    try {
      const startTime = performance.now();
      const dataPath = this.getDataPath(symbol);
      const response = await fetch(dataPath);

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const data: number[][] = await response.json();
      const loadTime = (performance.now() - startTime).toFixed(0);

      // 4. Cache the data
      this.cache.set(symbol, data);

      if (!isBackground) {
        console.log(`✅ ${symbol} loaded in ${loadTime}ms (${data.length} candles)`);
      } else {
        console.log(`📦 ${symbol} cached (${loadTime}ms, background)`);
      }

      return data;

    } catch (error) {
      console.error(`❌ Failed to load ${symbol}:`, error);
      throw error;

    } finally {
      this.downloadQueue.delete(symbol);
    }
  }

  /**
   * Wait for a stock that's currently downloading
   */
  private async waitForDownload(symbol: string): Promise<number[][]> {
    console.log(`⏳ Waiting for ${symbol} to finish downloading...`);

    // Poll until download completes
    while (this.downloadQueue.has(symbol)) {
      await this.sleep(50);
    }

    // Should be in cache now
    if (!this.cache.has(symbol)) {
      throw new Error(`${symbol} download failed`);
    }

    return this.cache.get(symbol)!;
  }

  // ==================== 遊戲邏輯接口 ====================

  /**
   * Get a random stock from cache (for gameplay)
   * Prioritizes unused stocks to maximize variety
   * Auto-triggers refill when running low
   */
  getRandomStock(): { symbol: string; data: number[][] } {
    const available = Array.from(this.cache.keys());

    if (available.length === 0) {
      throw new Error('No stocks available in cache');
    }

    // Prioritize unused stocks
    const unused = available.filter(s => !this.usedStocks.has(s));
    const pool = unused.length > 0 ? unused : available;

    const symbol = pool[Math.floor(Math.random() * pool.length)];
    const data = this.cache.get(symbol)!;

    // Mark as used
    this.markAsUsed(symbol);

    // Check inventory AFTER marking as used (so count is accurate)
    const unusedCount = this.getUnusedStockCount();
    console.log(`🎲 Selected: ${symbol} (${unusedCount} unused stocks remain)`);

    // Trigger refill if running low (non-blocking background operation)
    if (unusedCount < this.MIN_STOCK_POOL) {
      console.log(`📦 Stock pool low (${unusedCount}/${this.MIN_STOCK_POOL}), triggering refill...`);
      this.refillStockPool(this.REFILL_BATCH);
    }

    return { symbol, data };
  }

  /**
   * Get a specific stock (loads if not cached)
   */
  async getStock(symbol: string): Promise<number[][]> {
    return this.loadStock(symbol);
  }

  /**
   * Check if a stock is cached
   */
  isCached(symbol: string): boolean {
    return this.cache.has(symbol);
  }

  /**
   * Get list of all available stock symbols
   */
  getAvailableSymbols(): string[] {
    return this.manifest ? Object.keys(this.manifest.stocks) : [];
  }

  /**
   * Get list of cached stock symbols
   */
  getCachedSymbols(): string[] {
    return Array.from(this.cache.keys());
  }

  // ==================== 進度監控 ====================

  /**
   * Get current download progress
   */
  getProgress(): DownloadProgress {
    const total = this.manifest?.totalStocks || 0;
    const downloaded = this.cache.size;

    return {
      total,
      downloaded,
      percentage: total > 0 ? (downloaded / total) * 100 : 0,
      isComplete: downloaded === total && total > 0
    };
  }

  /**
   * Register progress callback
   */
  onProgress(callback: ProgressCallback): void {
    this.progressCallbacks.push(callback);
  }

  /**
   * Notify all progress callbacks
   */
  private notifyProgress(): void {
    const progress = this.getProgress();
    this.progressCallbacks.forEach(cb => {
      try {
        cb(progress);
      } catch (error) {
        console.error('Error in progress callback:', error);
      }
    });
  }

  // ==================== 工具方法 ====================

  /**
   * Load manifest.json for specified market type
   */
  private async loadManifest(marketType: MarketType): Promise<Manifest> {
    const manifestPath = this.getManifestPath(marketType);
    console.log(`📥 Loading manifest from: ${manifestPath}`);

    try {
      const response = await fetch(manifestPath);

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText} for ${manifestPath}`);
      }

      const manifest = await response.json();
      console.log(`✅ Manifest loaded: ${manifest.totalStocks} stocks, market type: ${manifest.marketType || 'unspecified'}`);
      return manifest;
    } catch (error) {
      console.error(`❌ Failed to load manifest from ${manifestPath}:`, error);
      throw error;
    }
  }

  /**
   * Get manifest path based on market type
   */
  private getManifestPath(marketType: MarketType): string {
    switch (marketType) {
      case MarketType.US_STOCK:
        return '/data/manifest.json';
      case MarketType.TW_STOCK:
        return '/data_tw/manifest.json';
      case MarketType.CRYPTO:
        return '/data_crypto/manifest.json';
      case MarketType.RANDOM:
        // Random mode: randomly select one of the three markets
        const markets = [MarketType.US_STOCK, MarketType.TW_STOCK, MarketType.CRYPTO];
        const randomMarket = markets[Math.floor(Math.random() * markets.length)];
        this.currentMarketType = randomMarket;
        console.log(`🎲 Random mode selected: ${randomMarket}`);
        return this.getManifestPath(randomMarket);
      default:
        return '/data/manifest.json';
    }
  }

  /**
   * Get data path for a symbol based on current market type
   * In mixed market mode, uses symbolMarketMap to determine the correct path
   */
  private getDataPath(symbol: string): string {
    // Convert symbol for filename (e.g., 2330.TW -> 2330_TW, BTC-USD -> BTC_USD)
    const fileSymbol = symbol.replace(/[\.-]/g, '_');

    // ✨ MIXED MARKET MODE - Look up symbol's market from map
    if (this.currentMarketType === MarketType.RANDOM && this.symbolMarketMap.has(symbol)) {
      const symbolMarket = this.symbolMarketMap.get(symbol)!;

      switch (symbolMarket) {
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

    // Single market mode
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

  /**
   * Shuffle array (Fisher-Yates algorithm)
   */
  private shuffleArray<T>(array: T[]): T[] {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }

  /**
   * Sleep utility
   */
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // ==================== 調試方法 ====================

  /**
   * Get manager status (for debugging)
   */
  getStatus() {
    return {
      initialized: this.manifest !== null,
      totalStocks: this.manifest?.totalStocks || 0,
      cachedStocks: this.cache.size,
      usedStocks: this.usedStocks.size,
      unusedStocks: this.getUnusedStockCount(),
      downloadingStocks: this.downloadQueue.size,
      isBackgroundDownloading: this.isBackgroundDownloading,
      progress: this.getProgress()
    };
  }

  /**
   * Clear cache (for debugging)
   */
  clearCache(): void {
    this.cache.clear();
    console.log('🗑️ Cache cleared');
  }
}

// Export singleton instance
export const stockDataManager = new StockDataManager();

// Expose to window for debugging
if (typeof window !== 'undefined') {
  (window as any).stockDataManager = stockDataManager;
}
