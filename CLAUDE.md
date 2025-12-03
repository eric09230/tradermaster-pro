# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

TradeMaster Pro is a React-based trading simulation game that lets users practice stock trading with real historical market data. The app uses a lightweight charting library with technical indicators and supports both long and short positions with market/limit/stop orders.

**Game Data**:
- **20 stocks** in database (AAPL, TSLA, NVDA, MSFT, AMZN, META, GOOGL, AMD, NFLX, COIN, BABA, INTC, UBER, JPM, V, NKE, SBUX, XOM, BA, MSTR)
- **~1250 candles per stock** (5 years of daily historical data)
- Each game session: **200 candles history** + **300 candles playable** = 500 total
- Start points selected from **high volatility periods** for engaging gameplay

## Development Commands

```bash
# Install dependencies
npm install

# Run development server (localhost:3000)
npm run dev

# Build for production
npm run build

# Preview production build
npm preview
```

## Architecture

### State Management (Zustand)
- Single global store: `store/gameStore.ts`
- All game state, trading logic, and order execution lives in the Zustand store
- Components consume state via `useGameStore()` hook
- Actions are exposed via `state.actions.*` pattern

### Data Flow
1. **Initialization**: `generateMarketData()` randomly selects a stock from `stock_data.json` (20 stocks, ~1250 candles each)
2. **High Volatility Selection**: Algorithm finds high volatility periods (top 30% by standard deviation) and randomly selects a start point
   - **Volatility Caching**: Results are cached per stock to avoid recalculation (performance optimization for 1250 candles)
   - Volatility is calculated over 20-day rolling windows, sampled every 5 days
3. **Progressive Reveal**: Game starts with 200 historical candles visible, then reveals one candle at a time as user advances (300 playable candles)
4. **Order Execution**: Pending limit/stop orders are checked and executed during `nextCandle()` based on OHLC data
5. **UI Display**: Header shows current stock symbol and progress indicator (e.g., "AAPL • 45/300")

### Project Structure & Import Paths

**⚠️ CRITICAL WARNING**: Before modifying ANY component file, **ALWAYS check App.tsx** to verify which components are actually imported and used! CLAUDE.md may become outdated if component structure changes.

**IMPORTANT**: This project uses a **flat structure** without `src/` directory.

```
tradermaster/
├── App.tsx                    # ⚠️ ROOT - Check here first for actual component imports!
├── index.tsx                  # Entry point
├── types.ts                   # TypeScript interfaces
├── vite.config.ts             # Vite config with '@' alias → project root
├── components/                # React components
│   ├── Header.tsx             # ✅ USED (imports AccountPanel)
│   ├── TradingChart.tsx       # ✅ USED
│   ├── RightPanel.tsx         # ✅ USED (main trading panel - right 25% of screen)
│   ├── AccountPanel.tsx       # ✅ USED (by Header)
│   ├── FloatingPlayback.tsx   # ✅ USED
│   ├── SummaryModal.tsx       # ✅ USED
│   ├── OHLCTooltip.tsx        # Helper component
│   ├── DraggablePanel.tsx     # Helper component
│   ├── ToolsPanel.tsx         # Legacy (was used by ControlPanel)
│   └── ControlPanel.tsx       # ❌ UNUSED (legacy file, replaced by RightPanel)
├── store/                     # Zustand state management
│   └── gameStore.ts
├── utils/                     # ✅ Core utilities (CANONICAL location)
│   ├── stockDataManager.ts   # ⚠️ SINGLE source of truth
│   ├── market.ts
│   ├── priceSnap.ts
│   └── throttle.ts
├── plugins/                   # Chart primitives
│   ├── TrendLinePrimitive.ts
│   ├── RayPrimitive.ts
│   └── ...
└── public/data/              # Stock data files
    ├── manifest.json
    └── stocks/*.json
```

**Import Path Rules** (MUST follow):
1. ✅ **All utils imports use relative paths**: `'../utils/stockDataManager'`
2. ❌ **DO NOT create `src/` directory** - causes duplicate file confusion
3. ✅ **Use Vite alias `@` for absolute imports**: `'@/types'` (optional, but relative paths preferred)
4. ⚠️ **stockDataManager.ts location**: `utils/stockDataManager.ts` (NOT `src/utils/`)

**Component Hierarchy** (Actual Usage):
```
App.tsx
├── Header.tsx
│   └── AccountPanel.tsx
├── TradingChart.tsx
├── RightPanel.tsx (Main trading UI - Order types, Buy/Sell controls, Drawing tools, Indicators)
├── SummaryModal.tsx
└── FloatingPlayback.tsx
```

**⚠️ MANDATORY: Before Any Component Modification**:
1. Check `App.tsx` to see which component is actually imported
2. If unsure, grep for imports: `grep -rn "import.*ComponentName"`
3. **Update this CLAUDE.md file if you discover the structure has changed**
4. Test the changes in the browser before marking task complete

**Common Mistake to Avoid**:
- ❌ Creating `src/utils/stockDataManager.ts` creates a duplicate that won't be used
- ✅ Always modify `utils/stockDataManager.ts` (project root level)

### Component Structure (Current)
- `App.tsx`: Root layout (Header → TradingChart → RightPanel → SummaryModal → FloatingPlayback)
- `Header.tsx`: Top navigation with stock name, candle progress, account balance, equity, P&L stats (imports AccountPanel)
- `TradingChart.tsx`: Manages lightweight-charts instance, renders candlesticks, volume, indicators, markers, and drawing tools
- `RightPanel.tsx`: Main trading interface (right 25% of screen) with:
  - Order type selector (MARKET/LIMIT/STOP) with help tooltip
  - Buy/Sell/Short/Cover controls with fees/margin help tooltip
  - Drawing tools section (collapsible)
  - Technical indicators section (collapsible)
  - Pending orders display (collapsible)
- `AccountPanel.tsx`: Account overview modal (triggered from Header)
- `FloatingPlayback.tsx`: Playback controls overlay
- `SummaryModal.tsx`: End-game results modal with win rate, total return vs benchmark
- `ControlPanel.tsx`: ❌ **LEGACY - NOT USED** (replaced by RightPanel)

### Trading System
- **Position Types**: Long (positive shares) and Short (negative shares)
- **Order Types**: MARKET (immediate execution), LIMIT (execute at price or better), STOP (stop-loss/stop-entry)
- **Commission**: 0.1% per trade (configurable in `types.ts:CONSTANTS`)
- **Short Selling Margin System**:
  - **Total Margin Required**: 150% of short position value
  - **Cash Deduction**: Only 50% additional margin (sell proceeds provide the other 100%)
  - **Example**: Short $10,000 worth of stock
    - Sell proceeds: $10,000 (locked as margin)
    - Additional margin: $5,000 (deducted from cash)
    - Total margin locked: $15,000 (150%)
    - Max short with $10,000 cash: $20,000 worth of stock
  - **Cover (Close Short)**: Return full margin (150%), pay for buyback cost + commission
  - **P&L Calculation**: (avgEntryPrice - coverPrice) × shares - commission

#### Order Execution Logic
All pending orders are checked and executed during `nextCandle()` in `gameStore.ts:145-211` based on OHLC data.

**Limit Orders** (execute at price or better):

| Order Type | Trigger Condition | Description |
|------------|------------------|-------------|
| Limit BUY | `low ≤ limit` | Open long position (buy at limit price or lower) |
| Limit COVER | `low ≤ limit` | Close short position (buy to cover at limit or lower) |
| Limit SELL | `high ≥ limit` | Close long position (sell at limit price or higher) |
| Limit SHORT | `high ≥ limit` | Open short position (sell short at limit or higher) |

**Stop Orders** (trigger on breakout/stop-loss):

| Order Type | Trigger Condition | Description |
|------------|------------------|-------------|
| Stop BUY | `high ≥ stop` | Breakout long entry (buy when price breaks above stop) |
| Stop COVER | `high ≥ stop` | Short stop-loss (buy to close when price rises to stop) |
| Stop SELL | `low ≤ stop` | Long stop-loss (sell to close when price falls to stop) |
| Stop SHORT | `low ≤ stop` | Breakout short entry (sell short when price breaks below stop) |

**Execution Price Logic**:
- **Limit BUY/COVER**: `executionPrice = min(open, limitPrice)` — fills at open if already below limit, otherwise at limit
- **Limit SELL/SHORT**: `executionPrice = max(open, limitPrice)` — fills at open if already above limit, otherwise at limit
- **Stop BUY/COVER**: `executionPrice = max(open, stopPrice)` — fills at stop if triggered by gap, otherwise at open
- **Stop SELL/SHORT**: `executionPrice = min(open, stopPrice)` — fills at stop if triggered by gap, otherwise at open

**User Interface**: Hover over the `(?)` icon next to "Order Type" in the RightPanel to see a tooltip with complete order execution rules.

### Chart Features
- **Technical Indicators**: SMA20, SMA50, EMA20, Bollinger Bands (calculated client-side)
- **Drawing Tools**: Advanced drawing system using lightweight-charts Primitives API
  - **Trend Line**: Two-point line segment between selected points
  - **Ray**: Line extending infinitely from start point through second point
  - **Price Range**: Measurement tool showing price difference and percentage change
  - **Horizontal Line**: Single-click horizontal price line (uses native `createPriceLine`)
  - **Fibonacci Retracement**: Shows key Fibonacci levels (0%, 23.6%, 38.2%, 50%, 61.8%, 78.6%, 100%)
- **Magnet Mode**: Smart price snapping feature
  - When enabled, automatically snaps drawing points to nearest OHLC price (High/Low/Open/Close)
  - Configurable snap threshold (default: 20 pixels)
  - Hold `Shift` key to temporarily toggle magnet mode
  - Visual indicator shows which price level was snapped to
  - Toggle button in Drawing Tools panel
- **Price Lines**: Auto-drawn for average entry price and pending orders
- **Trade Markers**: Up/down arrows on chart showing executed trades
- **Fullscreen Mode**: Expand chart to full screen

### Key Files
- `types.ts`: TypeScript interfaces, enums, game constants
- `utils/market.ts`: Market data generation, volatility calculation, equity calculation
- `utils/priceSnap.ts`: Price snapping logic for magnet mode
- `utils/throttle.ts`: Performance optimization utility for event throttling
- `plugins/TrendLinePrimitive.ts`: Trend line drawing primitive using Canvas API
- `plugins/RayPrimitive.ts`: Ray drawing primitive (infinite line)
- `plugins/PriceRangePrimitive.ts`: Price measurement primitive with labels
- `stock_data.json`: Real historical OHLC data for multiple stocks (format: `[open, high, low, close, volume]`)
- `vite.config.ts`: Vite configuration with path alias `@` → project root, port 3000

## Important Implementation Details

### Chart Lifecycle
The TradingChart component has careful cleanup logic to prevent crashes during unmount/resize:
- Chart initialization runs once on mount
- `chartReady` state flag prevents data updates to disposed charts
- All refs are nulled during cleanup
- Errors during marker updates are caught and swallowed to prevent app crashes
- Primitives are properly detached during cleanup to prevent memory leaks

### Drawing System Architecture
The drawing system uses lightweight-charts **Primitives API** instead of SVG overlays for better performance:
- **Primitives**: Custom drawing objects that integrate directly with the chart's Canvas rendering
- **Coordinate Conversion**: Primitives automatically handle time/price ↔ pixel coordinate conversions
- **Auto-Redraw**: Primitives redraw automatically when the chart updates (scroll, zoom, resize)
- **Performance**: Canvas-based rendering is faster than SVG, especially with multiple drawings
- **Storage**: All drawing state is managed in Zustand store (`drawings` array)
- **Lifecycle**: Primitives are attached via `series.attachPrimitive()` and detached via `series.detachPrimitive()`

### Magnet Mode Implementation
Price snapping algorithm for drawing tools:
1. On mouse move/click, get mouse Y coordinate
2. Convert all OHLC prices (High, Low, Open, Close) to Y coordinates
3. Calculate distance from mouse to each OHLC coordinate
4. If closest distance < threshold (default 20px), snap to that price
5. Otherwise, use exact coordinate → price conversion
6. Visual feedback shows which price level was snapped to
7. Shift key temporarily inverts magnet state for precision control

### Performance Optimizations
- **Volatility Caching**: High volatility points are calculated once per stock and cached in memory
  - Saves ~200ms per game initialization (important with 1250 candles vs original 503)
  - Cache persists across game sessions (until page reload)
- **Mouse Move Throttling**: Drawing preview updates are throttled to 16ms (60fps) to prevent excessive re-renders
- **Primitive Updates**: Only create new primitives when drawings change, not on every render
- **Canvas Rendering**: Primitives use Canvas API which is hardware-accelerated
- **Event Handlers**: `useCallback` prevents unnecessary function recreations

### Order Execution Edge Cases
- Market orders auto-advance the candle after execution
- Position is fully closed when shares reach near-zero (< 0.0001)
- Average entry price is weighted by position size when adding to positions
- Realized P&L is only calculated on closing trades (SELL/COVER actions)

### State Reset Behavior
- `initGame()`: Shows summary modal if previous game had trades, otherwise starts new game
- `reset()`: Force resets without showing summary (used for "Play Again" button)

## Configuration

The app expects a Gemini API key in `.env.local` (currently unused but referenced in vite config):
```
GEMINI_API_KEY=your_key_here
```

## Styling

Uses Tailwind CSS via CDN (configured in `index.html`). Custom slate color palette for dark trading terminal aesthetic. Scrollbar styling is customized in `index.html` inline styles.

## Recent Updates & Improvements

### 2025-01-27: Drawing Experience & UI Enhancements

#### 1. Fixed React Hooks Error
**Problem**: `useCallback` was being called inside `useEffect` in `TradingChart.tsx`, causing "Invalid hook call" error.

**Solution**:
- Moved `handleMouseMove` callback to component top level (outside `useEffect`)
- Used dual ref/state pattern for Shift key tracking to avoid unnecessary chart re-initialization
- `isShiftPressedRef` (ref) for event handlers, `isShiftPressed` (state) for UI rendering

**Files Changed**: `components/TradingChart.tsx:90-144, 402-425`

#### 2. Dynamic Crosshair Mode
**Feature**: Crosshair behavior now adapts to drawing mode for better precision.

**Implementation**:
- **Drawing Mode**: Crosshair uses free movement (`mode: 0`) for precise positioning
- **Normal Mode**: Crosshair locks to candle bars (`mode: 1`) for accurate OHLC reading
- Automatically switches via `useEffect` when `isDrawingMode` changes

**Files Changed**: `components/TradingChart.tsx:504-513`

**User Benefit**: No longer locked to K-bars when drawing, making it easier to position lines exactly where you want.

#### 3. Real-Time Preview Line System
**Feature**: TradingView-style preview visualization when drawing lines.

**Implementation**:
- Created new `PreviewLinePrimitive.ts` using lightweight-charts Primitives API
- **Dashed Line**: Semi-transparent blue dashed line (`rgba(59, 130, 246, 0.7)`) shows preview
- **Visual Markers**:
  - **First Point**: Large solid circle (6px radius) marks the anchor point
  - **Preview Point**: Hollow circle (4px radius) follows mouse cursor
- Auto-updates on mouse movement, managed via `useEffect` watching `drawingTempPoint` and `drawingPreviewPoint`

**Files Added**: `plugins/PreviewLinePrimitive.ts`

**Files Changed**: `components/TradingChart.tsx:84, 668-700`

**User Benefit**: Clear visual feedback showing exactly what line will be drawn before committing the second point.

#### 4. Fixed DraggablePanel Jump Bug
**Problem**: Panels jumped to incorrect position when starting to drag (offset calculation error).

**Root Cause**: Used `getBoundingClientRect()` which returns viewport-relative position, but panel position is parent-relative.

**Solution**: Calculate offset directly from `e.clientX - position.x` to maintain correct mouse-to-panel relationship.

**Files Changed**: `components/DraggablePanel.tsx:23-31`

#### 5. Tools Panel Reorganization
**Feature**: Moved drawing tools and indicators from floating panels to fixed sidebar.

**Implementation**:
- Created new `ToolsPanel.tsx` component with collapsible sections:
  - **Drawing Tools**: All drawing type buttons + Magnet toggle
  - **Indicators**: SMA20, SMA50, EMA20, Bollinger Bands toggles
  - **Pending Orders**: Shows active pending orders (only when present)
- All sections **default to collapsed** state for clean UI
- Fixed width (`w-56` / 224px) on right side of ControlPanel
- Removed floating `DraggablePanel` components from TradingChart

**Files Added**: `components/ToolsPanel.tsx`

**Files Changed**:
- `components/ControlPanel.tsx:6, 343-344` (import and integration)
- `components/TradingChart.tsx:6-7` (removed DraggablePanel imports and components)

**Layout**:
```
┌──────────────────────────────────────────────────────┐
│  ControlPanel (Bottom Trading Panel)                  │
├─────────┬──────────────────────────┬─────────────────┤
│Playback │   Order Ticket           │  Tools Panel    │
│Controls │   (Buy/Sell)             │  ┌────────────┐ │
│         │                          │  │Drawing▼    │ │
│         │                          │  ├────────────┤ │
│         │                          │  │Indicators▼ │ │
│         │                          │  ├────────────┤ │
│         │                          │  │Orders▼     │ │
│         │                          │  └────────────┘ │
└─────────┴──────────────────────────┴─────────────────┘
```

**User Benefit**: Tools no longer obstruct chart view, cleaner interface, default collapsed saves space.

#### 6. Order Type Selector UI Improvements
**Feature**: Enhanced order type buttons (MARKET/LIMIT/STOP) for better usability.

**Improvements**:
- **Wider Layout**: Container increased from `w-24` (96px) to `w-36` (144px)
- **Separated Buttons**: `gap-1` spacing between buttons (no longer crammed together)
- **Larger Click Targets**: Padding increased to `py-1.5`, font size to `text-[10px]`
- **Enhanced Visual Feedback**:
  - Selected state has blue glow effect (`shadow-lg shadow-blue-600/30`)
  - Each button has independent background (not grouped in one container)
- **Added Label**: "Order Type" label above buttons for clarity
- **Better Input Styling**: Larger padding and font size in price input

**Files Changed**: `components/ControlPanel.tsx:157-194`

**Visual Comparison**:
```
Before: [MARKET|LIMIT|STOP]  ← Cramped, hard to click
After:  [MARKET] [LIMIT] [STOP]  ← Spacious, clear selection
```

### Key Technical Patterns Established

1. **Primitives API for Drawing**: Always use `series.attachPrimitive()` for custom chart drawings (better performance than SVG)
2. **Ref for Event Handlers, State for UI**: When state changes would trigger expensive re-renders (like chart re-initialization), use refs for logic and state only for UI
3. **Collapsible Panels**: Default to collapsed state for cleaner UI, users can expand as needed
4. **Component Composition**: Break complex components into smaller, focused pieces (`ToolsPanel` from `TradingChart`)

---

### 2025-01-27 (Evening): Data Infrastructure & Performance Upgrade

#### 7. Order Type Tooltip System
**Feature**: Interactive help system explaining order execution rules.

**Implementation**:
- Added `(?)` icon next to "Order Type" label in ControlPanel
- Uses **React Portal** to render tooltip at document.body level (prevents z-index issues with chart)
- Tooltip shows two comprehensive tables:
  - **Limit Orders**: 4 order types with trigger conditions and descriptions
  - **Stop Orders**: 4 order types with trigger conditions and descriptions
- Color-coded order types (emerald for BUY, amber for SHORT/COVER, rose for SELL)

**Technical Details**:
- `createPortal(element, document.body)` ensures tooltip renders above all other elements
- State-controlled visibility via `showTooltip` and `onMouseEnter`/`onMouseLeave`
- Dynamic positioning using `getBoundingClientRect()` and `useEffect`
- Fixed encoding issue for Windows console (UTF-8 reconfiguration)

**Files Changed**:
- `components/ControlPanel.tsx:1-4, 26-28, 109-117, 180-187, 383-468` (Portal implementation)
- `CLAUDE.md:62-89` (added complete order execution logic tables)

**User Benefit**: New users can hover to learn order mechanics without leaving the app.

---

#### 8. Data Infrastructure Expansion (20 Stocks, 5-Year History)

**Objective**: Increase game variety and replayability by expanding data depth and breadth.

**Changes**:
1. **Stock Count**: 10 → **20 stocks**
   - Added 10 new stocks: BABA, INTC, UBER, JPM, V, NKE, SBUX, XOM, BA, MSTR
   - Diversified across sectors: Tech, Finance, Consumer, Energy, Crypto-related

2. **Historical Depth**: 2 years (503 candles) → **5 years (1250 candles)**
   - Modified `fetch_stock_data.py` parameter: `period='2y'` → `period='5y'`
   - Each stock now has ~1250 daily candles (except COIN with 1163)

3. **Data Quality System**:
   - Added `validate_data_quality()` function with automated checks:
     - Insufficient data (< 500 candles)
     - Null values detection
     - Invalid prices (≤ 0)
     - Excessive zero volume (> 10%)
   - Enhanced reporting with success/warning/failure categorization
   - UTF-8 console encoding fix for Windows emoji support

4. **Fetch Script Improvements**:
   - Progress indicator: `[5/20] Fetching META...`
   - Summary statistics: total candles, average per stock
   - Detailed quality warnings per stock
   - Color-coded output (✅ success, ⚠️ warnings, ❌ failed)

**Results**:
```
✅ 20/20 stocks fetched successfully
📊 Total candles: 25,027
📊 Average per stock: 1,251 candles
All stocks passed quality checks
```

**Files Changed**:
- `fetch_stock_data.py:1-8, 10-11, 13, 61-145` (complete rewrite with quality checks)

---

#### 9. Game Balance Adjustment (200 History + 300 Playable)

**Rationale**: Balance between historical context and focused gameplay.

**Changes**:
- **History Candles**: 100 → **200** (doubled for better context)
- **Playable Candles**: 400 → **300** (shortened for more focused sessions)
- **Total Candles**: Remains **500** (balanced game length)

**Impact**:
- More historical patterns visible before game starts
- Tighter focus on active trading period
- Better matches typical swing trading timeframes

**Files Changed**:
- `types.ts:165-167` (updated `INITIAL_HISTORY_COUNT` and comments)
- `utils/market.ts:74-76` (updated `minHistory` and `maxGameLength`)

---

#### 10. Volatility Calculation Performance Optimization

**Problem**: With 1250 candles (vs 503), volatility calculation became 2.5x slower (~200-300ms per stock selection).

**Solution**: Implemented in-memory caching system.

**Implementation**:
```typescript
// Cache structure
const VOLATILITY_CACHE: Record<string, number[]> = {};

// Modified findHighVolatilityPoints() to:
1. Check cache first (symbol-based key)
2. Return cached result if available (<5ms)
3. Calculate and cache if not found (~200-300ms first time)
4. Log cache hits for debugging
```

**Performance Impact**:
- **First selection** of stock: ~200-300ms (calculate + cache)
- **Subsequent selections** of same stock: <5ms (cache hit)
- **Speed improvement**: 40-60x faster for repeated stocks
- Cache persists until page reload

**Technical Details**:
- Added `symbol` parameter to `findHighVolatilityPoints()`
- Cache key: stock symbol (e.g., "AAPL")
- Cache value: array of high volatility indices
- Logging: "📦 Using cached volatility data" vs "🔄 Calculating volatility"

**Files Changed**:
- `utils/market.ts:12, 43-77, 106` (cache implementation)

---

#### 11. Stock Name & Progress Display in Header

**Feature**: Show current stock symbol and playable progress in real-time.

**Implementation**:
1. **State Management**:
   - Added `currentStock: string` to `GameState` interface
   - Modified `generateMarketData()` to return `{ data, symbol }`
   - Store updates `currentStock` in `initGame()` and `reset()`

2. **Progress Calculation**:
   ```typescript
   playableIndex = currentIndex - 200  // Subtract history
   totalPlayable = fullData.length - 200
   progress = "45/300"  // Current playable position
   ```

3. **UI Display**:
   - Stock symbol in blue monospace font
   - Progress indicator in gray monospace font
   - Separator dot between them
   - Located under "TradeMaster Pro" title

**Visual Layout**:
```
TradeMaster Pro
AAPL • 45/300
```

**Files Changed**:
- `types.ts:91` (added `currentStock` field)
- `utils/market.ts:67, 84, 107` (return object with symbol)
- `gameStore.ts:12, 77-85, 524-532` (store current stock)
- `Header.tsx:10, 13-17, 29-54` (UI display)

**User Benefit**:
- Always know which stock you're trading
- Track progress through playable period
- Better sense of game pacing

---

#### 12. Updated Documentation

**Changes to CLAUDE.md**:
- Updated "Project Overview" with 20 stocks and 5-year data specs
- Expanded "Data Flow" section with volatility caching explanation
- Added progress indicator to Header component description
- Added "Performance Optimizations" section with volatility caching details
- Added comprehensive "Recent Updates" section documenting all 2025-01-27 evening changes

**Documentation Additions**:
- Complete order execution logic tables (Limit and Stop orders)
- Execution price formulas with examples
- Data quality validation procedures
- Performance optimization strategies
- Stock selection algorithm details

---

### Summary of 2025-01-27 Evening Session

**Data Infrastructure**:
- ✅ 20 stocks (doubled from 10)
- ✅ 5-year history per stock (2.5x depth increase)
- ✅ 25,027 total candles in database
- ✅ Automated data quality validation

**Game Balance**:
- ✅ 200 history + 300 playable = 500 total
- ✅ Better historical context for analysis
- ✅ Focused trading sessions

**Performance**:
- ✅ Volatility caching (40-60x faster repeat selections)
- ✅ <5ms stock switching for cached stocks
- ✅ Smooth UX even with 2.5x more data

**User Experience**:
- ✅ Stock name displayed in Header
- ✅ Real-time progress indicator (45/300)
- ✅ Order type help tooltip
- ✅ Better onboarding for new users

**Code Quality**:
- ✅ Comprehensive data validation
- ✅ Enhanced error reporting
- ✅ Performance monitoring via console logs
- ✅ Updated documentation

**Technical Debt Resolved**:
- ✅ Windows UTF-8 encoding issues
- ✅ Z-index tooltip conflicts (Portal solution)
- ✅ Slow volatility recalculation (caching)




---

## Lazy Loading System (2025-01-27, Updated 2025-11-28)

### Overview

TradeMaster Pro implements a sophisticated **on-demand lazy loading system** to handle **236 stocks** (11.5 MB) with instant startup and minimal data transfer.

**Architecture**: Random initial load (20 stocks) + Smart inventory monitoring + On-demand refills

### Key Features

- **Fast Startup**: < 1 second initial load (20 randomly selected stocks)
- **Instant Gameplay**: No waiting for full dataset
- **On-Demand Loading**: Only downloads stocks as needed (saves 70-90% bandwidth)
- **Instant Refills**: Auto-triggers when selecting a stock if pool < 5 (no waiting)
- **Non-Blocking Downloads**: Refills happen in background without blocking gameplay
- **Complete Randomness**: All 236 stocks have equal chance of being selected
- **Progress Tracking**: Real-time download progress monitoring

### Data Structure

```
public/data/
├── manifest.json (43 KB)      # Stock metadata index
└── stocks/
    ├── AAPL.json (~51 KB)     # Individual stock files
    ├── TSLA.json
    ├── NVDA.json
    └── ... (236 files total)
```

**manifest.json** contains:
- Stock metadata (sector, volatility, avgVolume, candleCount)
- Sector mappings (17 sectors: Technology, Finance, Healthcare, etc.)
- File sizes and version info

### Stock Data Manager

**Location**: `utils/stockDataManager.ts`

**Core Service Layer** that handles:
1. **Initialization**: Loads manifest + selects 20 random stocks (all stocks have equal chance)
2. **Parallel Downloads**: Initial stocks downloaded concurrently
3. **Instant Inventory Check**: Checks unused stock count on every `getRandomStock()` call
4. **Auto-Trigger Refills**: Immediately starts downloading 10 more stocks when pool < 5
5. **Non-Blocking Downloads**: Refills happen in background (async, doesn't block gameplay)
6. **Memory Caching**: L1 cache for instant access
7. **Usage Tracking**: Marks stocks as "used" to prioritize variety
8. **Progress Callbacks**: Real-time notifications for UI updates

**Key Methods**:
```typescript
stockDataManager.initialize(20)              // Load 20 random initial stocks
stockDataManager.getRandomStock()            // Get unused stock (marks as used)
stockDataManager.getProgress()               // Check download progress
stockDataManager.getStatus()                 // Debug info (includes unusedStocks count)
```

**Exposed to window** for debugging: `window.stockDataManager`

### Stock Selection Strategy

**Initial Selection** (completely random):
1. Load manifest with metadata for all 236 stocks
2. Randomly shuffle all 236 stocks (Fisher-Yates algorithm)
3. Select first 20 stocks from shuffled array
4. Download these 20 stocks in parallel (~500ms)

**Rationale**:
- Every stock has equal opportunity to be selected
- High volatility comes from selecting volatile **periods** within each stock's 1250-candle history, not from the stock itself
- Low volatility stocks may have interesting volatile periods (crashes, rallies, earnings surprises)
- Better sector diversity (tech, finance, healthcare, energy, consumer, etc.)

**On-Demand Refills** (Instant Trigger):
1. Check happens **immediately** on every `getRandomStock()` call (not periodic polling)
2. If unused stocks < 5, **instantly** trigger refill of 10 more random stocks
3. Select from uncached stocks (not yet downloaded)
4. Download in background without blocking gameplay (async operation)
5. Player can continue playing while stocks download

**Gameplay Selection** (`getRandomStock()`):
1. Filter cached stocks into "unused" (not yet played) and "used" pools
2. Prioritize unused stocks for maximum variety
3. If all stocks used, allow reselection from entire cache
4. Mark selected stock as "used"
5. **Check inventory immediately** after marking as used
6. **Auto-trigger refill** if unused count < 5 (instant, non-blocking)
7. Log remaining unused count for debugging

### Integration Points

#### 1. **gameStore.ts**
- `initGame()` is now `async` and calls `stockDataManager.initialize(20)`
- Listens to download progress via `onProgress()` callback
- Updates state: `stocksDownloadProgress`, `availableStocksCount`

#### 2. **market.ts**
- `generateMarketData()` now uses `stockDataManager.getRandomStock()`
- Volatility caching still applies per-stock

#### 3. **App.tsx**
- Shows loading screen during `isInitializing`
- Handles async `initGame()` with error catching

#### 4. **types.ts**
- Added `isInitializing`, `stocksDownloadProgress`, `availableStocksCount` to GameState
- Changed `initGame` signature to `() => Promise<void>`

### Performance Metrics

#### First Visit (No Cache)
| Stage | Time | Data Size | Description |
|-------|------|-----------|-------------|
| Load manifest | ~50ms | 43 KB | Metadata index |
| Download 20 stocks | ~400-600ms | ~1 MB | Random stocks |
| **Ready to Play** | **< 1s** | - | ✅ Instant gameplay |
| On-demand refills | As needed | ~500 KB per 10 stocks | Smart inventory management |

#### Bandwidth Savings (Updated 2025-11-28)

| User Type | Games Played | Old System | New System | Savings |
|-----------|--------------|------------|------------|---------|
| **Light User** | 3-5 games | 11.5 MB | ~1 MB | **91%** ✅ |
| **Medium User** | 10-20 games | 11.5 MB | ~2-3 MB | **80%** ✅ |
| **Heavy User** | 50+ games | 11.5 MB | ~6-8 MB | **50%** ✅ |
| **Very Heavy User** | 100+ games | 11.5 MB | 11.5 MB | Eventually downloads all |

**Key Insight**: Most users only play 3-10 games, so downloading all 236 stocks wastes 70-90% of bandwidth.

### Data Statistics (236 Stocks)

**Top High-Volatility Stocks**:
1. MSTR - 6.03% (Crypto)
2. COIN - 5.46% (Finance)
3. W - 5.02% (Consumer)
4. SOFI - 4.67% (Finance)
5. RBLX - 4.44% (Media)

**Top High-Volume Stocks**:
1. NVDA - 396M shares/day
2. TSLA - 101M shares/day
3. F - 71M shares/day
4. AAPL - 71M shares/day
5. AMD - 61M shares/day

### Console Debug Commands

```javascript
// Check system status (now includes unusedStocks count)
stockDataManager.getStatus()
// Returns: { initialized, totalStocks, cachedStocks, usedStocks, unusedStocks, downloadingStocks, isBackgroundDownloading, progress }

// View cached stocks
stockDataManager.getCachedSymbols()

// Check download progress
stockDataManager.getProgress()

// Clear cache (for testing)
stockDataManager.clearCache()
```

### System Configuration

```typescript
// stockDataManager.ts constants
MIN_STOCK_POOL = 5     // Minimum unused stocks before triggering refill
REFILL_BATCH = 10      // Number of stocks to download per refill
```

**How It Works**:
- Check happens **on-demand** (every time `getRandomStock()` is called)
- No periodic polling → instant response when pool runs low
- Background download doesn't block gameplay

**Tuning Guidelines**:
- Increase `MIN_STOCK_POOL` (e.g., 10) → refill earlier, smoother experience
- Decrease `MIN_STOCK_POOL` (e.g., 3) → save bandwidth, wait longer to refill
- Increase `REFILL_BATCH` (e.g., 15) → fewer refills, larger downloads
- Decrease `REFILL_BATCH` (e.g., 5) → smaller downloads, more frequent refills

### Implementation Files

**Core System**:
- `utils/stockDataManager.ts` - Main lazy loading service (369 lines)
- `store/gameStore.ts` - Async initialization integration
- `utils/market.ts` - Modified to use stockDataManager
- `App.tsx` - Loading screen during initialization

**Data Generation**:
- `fetch_stock_data_250.py` - Production data fetcher
- `public/data/manifest.json` - Stock metadata (43 KB)
- `public/data/stocks/*.json` - 236 individual stock files

**Documentation**:
- `LAZY_LOADING.md` - Complete implementation guide
- `POC_TEST_RESULTS.md` - POC test results (20 stocks)
- `PRODUCTION_READY.md` - Production deployment guide (236 stocks)

### Known Issues

1. **React Strict Mode Duplicate Initialization**
   - Development mode executes `useEffect` twice
   - Second initialization detects existing cache and returns immediately
   - Does not affect production builds

2. **Failed Stock Symbols** (6 stocks)
   - SIVB, SQ, HES, MRO, PARA, ANSS
   - Total: 236/242 stocks successfully fetched (97.5%)

### Future Enhancements

**Service Worker** (Recommended):
- Implement persistent caching
- Second visit: < 0.5s startup (0 MB download)
- See `LAZY_LOADING.md` for implementation guide

### Performance Comparison

| Metric | Original (20 stocks) | v1 (236 stocks, full download) | v2 (On-Demand) | Improvement |
|--------|---------------------|-------------------------------|----------------|-------------|
| **Total Stocks** | 20 | 236 | 236 | Same |
| **Data Available** | 1 MB | 11.5 MB | 11.5 MB | Same |
| **Initial Download** | ~500 KB | ~1 MB | ~1 MB | Same |
| **Light User (5 games)** | ~500 KB | 11.5 MB ❌ | ~1 MB ✅ | **91% savings** |
| **Medium User (20 games)** | ~500 KB | 11.5 MB ❌ | ~2-3 MB ✅ | **80% savings** |
| **User Experience** | Excellent | Excellent | Excellent | ✅ Maintained |

---

### Update History

**2025-11-28**: On-Demand Loading System
- ✅ Changed from "top 50% volatility" to **completely random selection**
- ✅ Removed automatic background download of all 216 stocks
- ✅ Implemented **smart inventory monitoring** (checks every 30s)
- ✅ On-demand refills when unused stock pool < 5
- ✅ **70-90% bandwidth savings** for typical users
- ✅ All 236 stocks now have equal chance of selection
- ✅ Volatility optimization moved from stock selection to period selection

**2025-01-27**: Initial Lazy Loading Implementation
- ✅ 236 stocks with individual JSON files
- ✅ Manifest-based metadata system
- ✅ Background batch download system
- ✅ Progress tracking and callbacks

---

**Last Updated**: 2025-11-28
**Status**: ✅ Production Ready (On-Demand Loading)
**Total Stocks**: 236
**Data Size**: 11.5 MB (full dataset, downloaded as needed)
**Typical Usage**: 1-3 MB (70-90% savings)

---

## Troubleshooting Guide

### Issue: Code changes not reflected in browser

**Problem**: Modified `stockDataManager.ts` but changes not appearing

**Root Cause**: Browser cache or wrong file modified

**Solutions**:
1. **Hard refresh browser**: Ctrl+Shift+R (Windows) or Cmd+Shift+R (Mac)
2. **Verify correct file**: Always modify `utils/stockDataManager.ts` (NOT `src/utils/`)
3. **Check Vite HMR logs**: Look for `[vite] hmr update` in browser console
4. **Restart dev server**: Kill and restart `npm run dev`

### Issue: Duplicate stockDataManager files

**Problem**: Finding multiple `stockDataManager.ts` files causing confusion

**Prevention**:
- ✅ **ONLY** `utils/stockDataManager.ts` should exist
- ❌ Delete any `src/utils/stockDataManager.ts` (unused duplicate)
- ⚠️ Project uses **flat structure** (no `src/` directory)

**Verification**:
```bash
find . -name "stockDataManager.ts" | grep -v node_modules
# Should only return: ./utils/stockDataManager.ts
```

### Issue: Import path errors

**Problem**: `Cannot find module '../utils/stockDataManager'`

**Solution**: Check import paths follow project structure
```typescript
// ✅ Correct (from store/gameStore.ts)
import { stockDataManager } from '../utils/stockDataManager';

// ✅ Correct (from utils/market.ts)
import { stockDataManager } from './stockDataManager';

// ❌ Wrong (src/ doesn't exist)
import { stockDataManager } from '../src/utils/stockDataManager';
```

### Issue: Old background download still running

**Problem**: Console shows `"🔄 Starting background download: 201 stocks remaining"`

**Root Cause**: Browser cached old JavaScript bundle

**Solution**:
1. Hard refresh: Ctrl+Shift+R
2. Clear cache: DevTools → Network → Disable cache (checkbox)
3. Restart dev server
4. Check console for new message: `"🔍 Starting smart inventory monitoring"`
