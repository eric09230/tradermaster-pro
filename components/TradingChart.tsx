
import React, { useEffect, useRef, useState, useCallback } from 'react';
import { createChart, ColorType, IChartApi, ISeriesApi, CandlestickSeries, LineSeries, HistogramSeries, MouseEventParams, SeriesMarker, Time } from 'lightweight-charts';
import { useGameStore } from '../store/gameStore';
import { OhlcData, ActionType, TooltipMode, DrawingType, Drawing, DrawingPoint } from '../types';
import { Maximize2, Minimize2, Magnet } from 'lucide-react';
import { OHLCTooltip } from './OHLCTooltip';
import { TrendLinePrimitive } from '../plugins/TrendLinePrimitive';
import { RayPrimitive } from '../plugins/RayPrimitive';
import { PriceRangePrimitive } from '../plugins/PriceRangePrimitive';
import { PreviewLinePrimitive } from '../plugins/PreviewLinePrimitive';
import { snapToOHLC } from '../utils/priceSnap';
import { throttle } from '../utils/throttle';
import { getPricePrecision, getMinMove, formatPrice } from '../utils/format';

// --- Helper: 計算點 (x,y) 到線段 (x1,y1)-(x2,y2) 的最短距離 ---
function pDistance(x: number, y: number, x1: number, y1: number, x2: number, y2: number) {
  const A = x - x1;
  const B = y - y1;
  const C = x2 - x1;
  const D = y2 - y1;

  const dot = A * C + B * D;
  const len_sq = C * C + D * D;

  let param = -1;
  if (len_sq !== 0) param = dot / len_sq;

  let xx, yy;

  if (param < 0) {
    xx = x1;
    yy = y1;
  } else if (param > 1) {
    xx = x2;
    yy = y2;
  } else {
    xx = x1 + param * C;
    yy = y1 + param * D;
  }

  const dx = x - xx;
  const dy = y - yy;
  return Math.sqrt(dx * dx + dy * dy);
}

// Moving Average Helpers
const calculateSMA = (data: OhlcData[], count: number) => {
  const avg = (data: OhlcData[]) => data.reduce((a, b) => a + b.close, 0) / data.length;
  const result = [];
  for (let i = count; i < data.length; i++) {
    result.push({ time: data[i].time, value: avg(data.slice(i - count, i)) });
  }
  return result;
};

const calculateEMA = (data: OhlcData[], count: number) => {
  const k = 2 / (count + 1);
  const result = [];
  let ema = data[0].close;
  for (let i = 0; i < data.length; i++) {
    const price = data[i].close;
    ema = price * k + ema * (1 - k);
    if (i >= count) result.push({ time: data[i].time, value: ema });
  }
  return result;
};

const calculateBollinger = (data: OhlcData[], count: number, mult: number) => {
  const upper = [];
  const lower = [];
  for (let i = count; i < data.length; i++) {
    const slice = data.slice(i - count, i);
    const avg = slice.reduce((a, b) => a + b.close, 0) / slice.length;
    const squareDiffs = slice.map((val) => Math.pow(val.close - avg, 2));
    const variance = squareDiffs.reduce((a, b) => a + b, 0) / slice.length;
    const stdDev = Math.sqrt(variance);

    upper.push({ time: data[i].time, value: avg + stdDev * mult });
    lower.push({ time: data[i].time, value: avg - stdDev * mult });
  }
  return { upper, lower };
};

export const TradingChart: React.FC = () => {
  // Price Chart Refs
  const priceChartContainerRef = useRef<HTMLDivElement>(null);
  const priceChartRef = useRef<IChartApi | null>(null);
  const seriesRef = useRef<ISeriesApi<"Candlestick"> | null>(null);

  // Volume Chart Refs
  const volumeChartContainerRef = useRef<HTMLDivElement>(null);
  const volumeChartRef = useRef<IChartApi | null>(null);
  const volumeSeriesRef = useRef<ISeriesApi<"Histogram"> | null>(null);

  // Get state from Zustand store FIRST (before any hooks that use these values)
  const {
    visibleData, fullData, avgEntryPrice, shares, pendingOrders, trades,
    showSMA5, showSMA10, showSMA20, showSMA60, showSMA150, showBollinger,
    actions, isDrawingMode, currentDrawingType, drawingTempPoint, drawingPreviewPoint, drawings, userSettings,
    isFullscreen
  } = useGameStore();

  // Use state to track when chart is truly ready for data
  const [chartReady, setChartReady] = useState(false);
  const [tooltipData, setTooltipData] = useState<OhlcData | null>(null);
  const [snapInfo, setSnapInfo] = useState<{ price: number; type: string } | null>(null);
  const [isShiftPressed, setIsShiftPressed] = useState(false);
  const [isDraggingOrder, setIsDraggingOrder] = useState(false); // Track dragging state for cursor styling

  // Order drag handles state
  const [orderHandles, setOrderHandles] = useState<Array<{ id: string; price: number; y: number; x: number }>>([]);
  const [hoveredHandleId, setHoveredHandleId] = useState<string | null>(null);

  // Dragging state for pending orders (use refs to avoid closure issues in useEffect)
  const isDraggingOrderRef = useRef(false);
  const draggedOrderIdRef = useRef<string | null>(null);
  const draggedOrderPriceRef = useRef<number | null>(null); // Track current dragged price
  const dragStartYRef = useRef<number | null>(null); // Track initial mouse Y position

  // Use ref for isShiftPressed to avoid chart re-initialization when it changes
  const isShiftPressedRef = useRef(false);

  // Indicators Refs
  const sma5Ref = useRef<ISeriesApi<"Line"> | null>(null);
  const sma10Ref = useRef<ISeriesApi<"Line"> | null>(null);
  const sma20Ref = useRef<ISeriesApi<"Line"> | null>(null);
  const sma60Ref = useRef<ISeriesApi<"Line"> | null>(null);
  const sma150Ref = useRef<ISeriesApi<"Line"> | null>(null);
  const bbUpperRef = useRef<ISeriesApi<"Line"> | null>(null);
  const bbLowerRef = useRef<ISeriesApi<"Line"> | null>(null);
  const priceLinesRef = useRef<any[]>([]);
  const drawingLinesRef = useRef<any[]>([]);
  const orderPriceLinesRef = useRef<Map<string, any>>(new Map()); // Map order ID to price line
  const primitivesRef = useRef<Map<string, any>>(new Map());
  const previewPrimitiveRef = useRef<PreviewLinePrimitive | null>(null);
  const visibleDataRef = useRef<OhlcData[]>([]);

  // Handle ESC key to exit fullscreen
  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFullscreen) {
        actions.toggleFullscreen();
      }
    };

    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [isFullscreen, actions]);

  // Resize charts when fullscreen state changes
  useEffect(() => {
    console.log('🖼️ Fullscreen state changed:', isFullscreen);

    // Force browser reflow/repaint
    if (!isFullscreen) {
      // Trigger reflow when exiting fullscreen
      window.dispatchEvent(new Event('resize'));
    }

    // Delay to allow DOM update
    setTimeout(() => {
      if (priceChartRef.current && priceChartContainerRef.current) {
        const width = priceChartContainerRef.current.clientWidth;
        const height = priceChartContainerRef.current.clientHeight;
        console.log('📊 Price chart resize:', { width, height });
        priceChartRef.current.resize(width, height);
      }
      if (volumeChartRef.current && volumeChartContainerRef.current) {
        const width = volumeChartContainerRef.current.clientWidth;
        const height = volumeChartContainerRef.current.clientHeight;
        console.log('📊 Volume chart resize:', { width, height });
        volumeChartRef.current.resize(width, height);
      }
    }, 100);
  }, [isFullscreen]);

  // Handle mouse move for drawing preview with throttling and magnet snap
  // Must be defined at component level (not inside useEffect) to follow Rules of Hooks
  const handleMouseMove = useCallback(
    throttle((param: MouseEventParams) => {
      const state = useGameStore.getState();

      // [新增] 如果没有数据,直接返回,避免计算坐标出错
      if (visibleDataRef.current.length === 0) return;

      // Update drawing preview when in drawing mode
      if (state.isDrawingMode && param.point && param.time && seriesRef.current && priceChartRef.current) {
        let price = seriesRef.current.coordinateToPrice(param.point.y);
        const time = priceChartRef.current.timeScale().coordinateToTime(param.point.x);

        if (price === null || time === null) return;

        // Apply magnet snap if enabled (unless Shift is pressed to temporarily disable)
        const magnetActive = state.userSettings.magnetEnabled && !isShiftPressedRef.current;

        if (magnetActive) {
          // Find the candle at this time
          const candle = visibleDataRef.current.find(d => d.time === param.time);

          if (candle) {
            const snapResult = snapToOHLC(
              param.point.y,
              candle,
              seriesRef.current,
              state.userSettings.magnetThreshold
            );

            price = snapResult.price;

            // Update snap info for visual feedback
            if (snapResult.snappedTo) {
              setSnapInfo({ price: snapResult.price, type: snapResult.snappedTo });
            } else {
              setSnapInfo(null);
            }
          }
        } else {
          setSnapInfo(null);
        }

        // For HORIZONTAL_LINE: always show preview (no temp point needed)
        // For multi-point tools: only show preview after first point is placed
        const shouldUpdate = state.currentDrawingType === DrawingType.HORIZONTAL_LINE || state.drawingTempPoint;
        if (shouldUpdate) {
          actions.setDrawingPreviewPoint({ time: time as string, price });
        }
      } else if (state.drawingPreviewPoint) {
        // Clear preview when not in drawing mode
        actions.setDrawingPreviewPoint(null);
        setSnapInfo(null);
      }
    }, 16),
    []
  ); // 16ms ≈ 60fps, empty deps since we use refs for state

  // Initialize Charts
  useEffect(() => {
    if (!priceChartContainerRef.current || !volumeChartContainerRef.current) return;

    const commonOptions = {
      layout: {
        background: { type: ColorType.Solid, color: '#0f172a' },
        textColor: '#94a3b8',
      },
      grid: {
        vertLines: { color: '#1e293b' },
        horzLines: { color: '#1e293b' },
      },
      timeScale: {
        borderColor: '#334155',
        timeVisible: false,
        visible: false,
        fixLeftEdge: false,
        fixRightEdge: false,
        barSpacing: 8,
        rightOffset: 5,
        lockVisibleTimeRangeOnResize: true,
        shiftVisibleRangeOnNewBar: true,
      },
      crosshair: {
        mode: 1,
      }
    };

    // Create Price Chart
    const priceChart = createChart(priceChartContainerRef.current, {
      ...commonOptions,
      width: priceChartContainerRef.current.clientWidth,
      height: priceChartContainerRef.current.clientHeight,
      rightPriceScale: {
        borderColor: '#334155',
        minimumWidth: 70,
        scaleMargins: {
          top: 0.1,
          bottom: 0.1,
        },
      },
      leftPriceScale: {
        visible: false,
      },
    });

    // Create Volume Chart
    const volumeChart = createChart(volumeChartContainerRef.current, {
      ...commonOptions,
      width: volumeChartContainerRef.current.clientWidth,
      height: volumeChartContainerRef.current.clientHeight,
      rightPriceScale: {
        borderColor: '#334155',
        minimumWidth: 70,
        scaleMargins: {
          top: 0.1,
          bottom: 0.1,
        },
      },
      leftPriceScale: {
        visible: false,
      },
    });

    // Candlestick Series
    // 1. 獲取當前數據的參考價格（可以用最後一根收盤價，或第一根）
    const lastPrice = fullData[fullData.length - 1]?.close || 100;

    // 2. 計算精度和最小跳動
    const precision = getPricePrecision(lastPrice);
    const minMove = getMinMove(lastPrice);

    const candlestickSeries = priceChart.addSeries(CandlestickSeries, {
      upColor: '#10b981',
      downColor: '#ef4444',
      borderVisible: false,
      wickUpColor: '#10b981',
      wickDownColor: '#ef4444',
      priceScaleId: 'right',
      // 🔥 動態價格精度設定
      priceFormat: {
        type: 'price',
        precision: precision, // 設定小數點位數 (例如 8)
        minMove: minMove,     // 設定最小跳動 (例如 0.00000001)
      },
    });

    // Volume Series
    const volumeSeries = volumeChart.addSeries(HistogramSeries, {
      color: '#475569',
      priceFormat: {
        type: 'volume',
      },
      priceScaleId: 'right',
    });

    // Indicator Series (on price chart)
    const sma5 = priceChart.addSeries(LineSeries, { color: '#ec4899', lineWidth: 1, visible: false, title: 'SMA 5', priceScaleId: 'right' });
    const sma10 = priceChart.addSeries(LineSeries, { color: '#8b5cf6', lineWidth: 1, visible: false, title: 'SMA 10', priceScaleId: 'right' });
    const sma20 = priceChart.addSeries(LineSeries, { color: '#f59e0b', lineWidth: 1, visible: false, title: 'SMA 20', priceScaleId: 'right' });
    const sma60 = priceChart.addSeries(LineSeries, { color: '#3b82f6', lineWidth: 2, visible: false, title: 'SMA 60', priceScaleId: 'right' });
    const sma150 = priceChart.addSeries(LineSeries, { color: '#10b981', lineWidth: 2, visible: false, title: 'SMA 150', priceScaleId: 'right' });
    const bbUpper = priceChart.addSeries(LineSeries, { color: '#06b6d4', lineWidth: 1, visible: false, title: 'BB Upper', priceScaleId: 'right' });
    const bbLower = priceChart.addSeries(LineSeries, { color: '#06b6d4', lineWidth: 1, visible: false, title: 'BB Lower', priceScaleId: 'right' });

    priceChartRef.current = priceChart;
    volumeChartRef.current = volumeChart;
    seriesRef.current = candlestickSeries;
    volumeSeriesRef.current = volumeSeries;
    sma5Ref.current = sma5;
    sma10Ref.current = sma10;
    sma20Ref.current = sma20;
    sma60Ref.current = sma60;
    sma150Ref.current = sma150;
    bbUpperRef.current = bbUpper;
    bbLowerRef.current = bbLower;

    // Synchronize time scales between charts
    const syncTimeScale = (sourceChart: IChartApi, targetChart: IChartApi) => {
      sourceChart.timeScale().subscribeVisibleLogicalRangeChange((timeRange) => {
        if (timeRange) {
          targetChart.timeScale().setVisibleLogicalRange(timeRange);
        }
      });
    };

    syncTimeScale(priceChart, volumeChart);
    syncTimeScale(volumeChart, priceChart);

    // Synchronize crosshair movement and update tooltip
    const updateTooltip = (param: MouseEventParams) => {
      if (param.time) {
        const dataPoint = param.seriesData.get(candlestickSeries) as any;
        if (dataPoint) {
          // Get volume from visibleDataRef
          const foundData = visibleDataRef.current.find(d => d.time === param.time);
          const volume = foundData?.volume || 0;

          setTooltipData({
            time: param.time as string,
            open: dataPoint.open,
            high: dataPoint.high,
            low: dataPoint.low,
            close: dataPoint.close,
            volume: volume
          });
        }
      } else {
        setTooltipData(null);
      }
    };

    // Handle mouse move for order dragging
    const handleMouseMoveForOrders = (param: MouseEventParams) => {
      // [修改] 增加 visibleDataRef.current.length === 0 的检查
      if (!param.point || !seriesRef.current || visibleDataRef.current.length === 0) return;

      // If dragging an order, update its price in ref (not store yet)
      if (isDraggingOrderRef.current && draggedOrderIdRef.current && seriesRef.current) {
        try {
          // [修改] 加上 try-catch 保护
          const newPrice = seriesRef.current.coordinateToPrice(param.point.y);

          if (newPrice !== null) {
            console.log('🔄 Dragging order to new price:', newPrice);
            // Update the ref, this will trigger price line update in useEffect
            draggedOrderPriceRef.current = newPrice;

            // Manually update the price line immediately for smooth dragging
            const priceLine = orderPriceLinesRef.current.get(draggedOrderIdRef.current);
            if (priceLine && seriesRef.current) {
              // Remove old line
              try { seriesRef.current.removePriceLine(priceLine); } catch (e) { }

              // Create new line at new price
              const state = useGameStore.getState();
              const order = state.pendingOrders.find(o => o.id === draggedOrderIdRef.current);
              if (order) {
                const newLine = seriesRef.current.createPriceLine({
                  price: newPrice,
                  color: '#f59e0b',
                  lineWidth: 2,
                  lineStyle: 1,
                  axisLabelVisible: true,
                  title: `${order.type} ${order.action}`,
                });
                orderPriceLinesRef.current.set(draggedOrderIdRef.current, newLine);
              }
            }
          }
        } catch (e) {
          console.warn('Order drag calc error');
        }
      }
    };

    // Combined crosshair move handler for both drawing preview and order dragging
    priceChart.subscribeCrosshairMove((param) => {
      // [新增] 关键修复:如果没有数据(切换市场中),停止所有计算并隐藏 Tooltip
      if (visibleDataRef.current.length === 0) {
        setTooltipData(null);
        return;
      }

      // Handle drawing preview
      handleMouseMove(param);

      // Handle order dragging
      handleMouseMoveForOrders(param);

      // [修改] Handle volume chart sync and tooltip
      if (param.time && volumeSeriesRef.current && visibleDataRef.current.length > 0) {
        try {
          // 这里容易在切换数据瞬间报错，加上 try-catch 保护
          volumeChart.setCrosshairPosition(param.point?.x ?? 0, param.time, volumeSeriesRef.current);
          updateTooltip(param);
        } catch (e) {
          // 忽略同步错误，防止应用崩溃
          console.warn('Volume chart sync skipped frame');
        }
      } else {
        volumeChart.clearCrosshairPosition();
        setTooltipData(null);
      }
    });

    volumeChart.subscribeCrosshairMove((param) => {
      // [新增] 检查数据是否存在
      if (visibleDataRef.current.length === 0) {
        setTooltipData(null);
        return;
      }

      // Only sync crosshair if we have valid data (prevents errors during market switching)
      // Use seriesRef.current instead of local variable to handle market switching
      if (param.time && seriesRef.current && visibleDataRef.current.length > 0) {
        try {
          // [修改] 加上 try-catch 保护
          priceChart.setCrosshairPosition(param.point?.x ?? 0, param.time, seriesRef.current);
          updateTooltip(param);
        } catch (e) {
          console.warn('Price chart sync skipped frame');
        }
      } else {
        priceChart.clearCrosshairPosition();
        setTooltipData(null);
      }
    });

    // Trigger state to allow data effect to run
    setChartReady(true);

    // Handle Resize
    const handleResize = () => {
      if (priceChartContainerRef.current && priceChartRef.current) {
        priceChartRef.current.applyOptions({
          width: priceChartContainerRef.current.clientWidth,
          height: priceChartContainerRef.current.clientHeight
        });
      }
      if (volumeChartContainerRef.current && volumeChartRef.current) {
        volumeChartRef.current.applyOptions({
          width: volumeChartContainerRef.current.clientWidth,
          height: volumeChartContainerRef.current.clientHeight
        });
      }
    };
    window.addEventListener('resize', handleResize);

    // Handle Click for Drawing (on price chart) with magnet snap
    priceChart.subscribeClick((param: MouseEventParams) => {
      const state = useGameStore.getState();

      // Only handle drawing clicks, order dragging is handled by drag handles
      if (state.isDrawingMode && param.point && param.time && seriesRef.current) {
        let price = seriesRef.current.coordinateToPrice(param.point.y);

        if (price !== null) {
          // Apply magnet snap on click (unless Shift is pressed)
          const magnetActive = state.userSettings.magnetEnabled && !isShiftPressedRef.current;

          if (magnetActive) {
            const candle = visibleDataRef.current.find(d => d.time === param.time);

            if (candle) {
              const snapResult = snapToOHLC(
                param.point.y,
                candle,
                seriesRef.current,
                state.userSettings.magnetThreshold
              );

              price = snapResult.price;
            }
          }

          actions.handleChartClick(param.time as string, price);
        }
      }
    });

    // Handle mouse up to end dragging
    const handleMouseUp = () => {
      if (isDraggingOrderRef.current && draggedOrderIdRef.current && draggedOrderPriceRef.current !== null) {
        console.log('🏁 Ending drag, final price:', draggedOrderPriceRef.current);
        // Dragging complete, update the store with final price
        actions.updatePendingOrderPrice(draggedOrderIdRef.current, draggedOrderPriceRef.current);

        // Reset dragging state
        isDraggingOrderRef.current = false;
        draggedOrderIdRef.current = null;
        draggedOrderPriceRef.current = null;
        dragStartYRef.current = null;
        setIsDraggingOrder(false);

        // Re-enable chart interactions
        priceChart.applyOptions({
          handleScroll: { mouseWheel: true, pressedMouseMove: true }
        });
      }
    };

    // Handle mouse move during dragging
    const handleMouseMoveWhileDragging = (e: MouseEvent) => {
      if (!isDraggingOrderRef.current || !dragStartYRef.current || !seriesRef.current) return;
      if (!priceChartContainerRef.current) return;

      const rect = priceChartContainerRef.current.getBoundingClientRect();
      const y = e.clientY - rect.top;

      // Convert Y coordinate to price
      const newPrice = seriesRef.current.coordinateToPrice(y);
      if (newPrice !== null && newPrice > 0) {
        console.log('🔄 Dragging order to new price:', formatPrice(newPrice));
        draggedOrderPriceRef.current = newPrice;

        // Update the dragged order's price line in real-time
        if (draggedOrderIdRef.current) {
          const priceLine = orderPriceLinesRef.current.get(draggedOrderIdRef.current);
          if (priceLine && seriesRef.current) {
            try { seriesRef.current.removePriceLine(priceLine); } catch (e) { }

            const state = useGameStore.getState();
            const order = state.pendingOrders.find(o => o.id === draggedOrderIdRef.current);
            if (order) {
              const newLine = seriesRef.current.createPriceLine({
                price: newPrice,
                color: '#3b82f6', // Blue during dragging
                lineWidth: 3,
                lineStyle: 2, // Dashed
                axisLabelVisible: true,
                title: `${order.type} ${order.action}`,
              });
              orderPriceLinesRef.current.set(draggedOrderIdRef.current, newLine);
            }
          }
        }
      }
    };

    window.addEventListener('mouseup', handleMouseUp);
    window.addEventListener('mousemove', handleMouseMoveWhileDragging);

    // Handle double-click to cancel order OR delete drawing
    const handleDoubleClickOnChart = (e: MouseEvent) => {
      if (!priceChartContainerRef.current || !seriesRef.current || !priceChartRef.current) return;

      const rect = priceChartContainerRef.current.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;

      const state = useGameStore.getState();

      // 如果正在畫圖模式，不執行刪除
      if (state.isDrawingMode) return;

      const hitThreshold = 10; // 點擊容許範圍 (像素)
      let clickedOrderId: string | null = null;
      let clickedDrawingId: string | null = null;

      // 1. 檢查是否點擊到訂單 (Pending Orders)
      state.pendingOrders.forEach(order => {
        const orderY = seriesRef.current!.priceToCoordinate(order.price);
        if (orderY !== null && Math.abs(mouseY - orderY) <= hitThreshold) {
          clickedOrderId = order.id;
        }
      });

      if (clickedOrderId) {
        actions.cancelOrder(clickedOrderId);
        return; // 如果刪除了訂單，就不要繼續檢查畫線
      }

      // 2. 檢查是否點擊到畫線 (Drawings) - 新增功能
      const timeScale = priceChartRef.current.timeScale();

      // 反向遍歷 (從最新畫的開始檢查)，這樣重疊時會先刪除最上面的
      for (let i = state.drawings.length - 1; i >= 0; i--) {
        const drawing = state.drawings[i];

        // A. 水平線 (Horizontal Line)
        if (drawing.type === DrawingType.HORIZONTAL_LINE && drawing.price) {
          const lineY = seriesRef.current.priceToCoordinate(drawing.price);
          if (lineY !== null && Math.abs(mouseY - lineY) <= hitThreshold) {
            clickedDrawingId = drawing.id;
            break;
          }
        }
        // B. 線段類 (Trend Line, Ray, Price Range, Fibonacci)
        // 這些都需要兩個點來計算距離
        else if (drawing.point1 && drawing.point2) {
           const x1 = timeScale.timeToCoordinate(drawing.point1.time as Time);
           const y1 = seriesRef.current.priceToCoordinate(drawing.point1.price);
           const x2 = timeScale.timeToCoordinate(drawing.point2.time as Time);
           const y2 = seriesRef.current.priceToCoordinate(drawing.point2.price);

           // 確保座標有效
           if (x1 !== null && y1 !== null && x2 !== null && y2 !== null) {
             const dist = pDistance(mouseX, mouseY, x1, y1, x2, y2);

             if (dist <= hitThreshold) {
               clickedDrawingId = drawing.id;
               break;
             }
           }
        }
      }

      if (clickedDrawingId) {
        console.log('🗑️ Double click deleted drawing:', clickedDrawingId);
        actions.removeDrawing(clickedDrawingId);
      }
    };

    if (priceChartContainerRef.current) {
      priceChartContainerRef.current.addEventListener('dblclick', handleDoubleClickOnChart);
    }

    return () => {
      setChartReady(false);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('mouseup', handleMouseUp);
      window.removeEventListener('mousemove', handleMouseMoveWhileDragging);
      if (priceChartContainerRef.current) {
        priceChartContainerRef.current.removeEventListener('dblclick', handleDoubleClickOnChart);
      }

      // Clean up primitives
      if (seriesRef.current) {
        // Clean up preview primitive
        if (previewPrimitiveRef.current) {
          try {
            seriesRef.current.detachPrimitive(previewPrimitiveRef.current);
          } catch (e) {
            // Swallow errors during cleanup
          }
        }
        // Clean up drawing primitives
        primitivesRef.current.forEach((primitive) => {
          try {
            seriesRef.current?.detachPrimitive(primitive);
          } catch (e) {
            // Swallow errors during cleanup
          }
        });
      }
      primitivesRef.current.clear();
      previewPrimitiveRef.current = null;
      orderPriceLinesRef.current.clear();

      if (priceChartRef.current) {
        priceChartRef.current.remove();
        priceChartRef.current = null;
      }
      if (volumeChartRef.current) {
        volumeChartRef.current.remove();
        volumeChartRef.current = null;
      }

      seriesRef.current = null;
      volumeSeriesRef.current = null;
      sma5Ref.current = null;
      sma10Ref.current = null;
      sma20Ref.current = null;
      sma60Ref.current = null;
      sma150Ref.current = null;
      bbUpperRef.current = null;
      bbLowerRef.current = null;
      priceLinesRef.current = [];
      drawingLinesRef.current = [];
    };
  }, []);

  // Handle Shift key for temporary magnet toggle
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Shift') {
        isShiftPressedRef.current = true;
        setIsShiftPressed(true);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Shift') {
        isShiftPressedRef.current = false;
        setIsShiftPressed(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, []);

  // Update Data & Indicators & Markers
  useEffect(() => {
    if (!chartReady || !seriesRef.current || !priceChartRef.current || !volumeChartRef.current) return;

    // Update ref for crosshair callback (clear when empty to prevent stale data)
    visibleDataRef.current = visibleData;

    if (visibleData.length > 0) {
      // 🔥 動態更新價格精度（當切換到不同價格範圍的股票時）
      const lastPrice = visibleData[visibleData.length - 1]?.close || 100;
      const precision = getPricePrecision(lastPrice);
      const minMove = getMinMove(lastPrice);

      seriesRef.current.applyOptions({
        priceFormat: {
          type: 'price',
          precision: precision,
          minMove: minMove,
        },
      });

      seriesRef.current.setData(visibleData);

      // Update Volume Data
      if (volumeSeriesRef.current) {
        const volumeData = visibleData.map((d) => {
          const isUp = d.close >= d.open;
          return {
            time: d.time as Time,
            value: d.volume,
            color: isUp ? '#10b981' : '#ef4444'
          };
        });
        volumeSeriesRef.current.setData(volumeData);
      }

      // Force time scale alignment after data update
      if (priceChartRef.current && volumeChartRef.current) {
        // Use a slight delay to ensure both charts are fully rendered
        setTimeout(() => {
          if (priceChartRef.current && volumeChartRef.current) {
            const priceRange = priceChartRef.current.timeScale().getVisibleLogicalRange();
            if (priceRange) {
              volumeChartRef.current.timeScale().setVisibleLogicalRange(priceRange);
            }
            // Force scroll alignment
            const priceScroll = priceChartRef.current.timeScale().scrollPosition();
            volumeChartRef.current.timeScale().scrollToPosition(priceScroll, false);
          }
        }, 0);
      }

      // Update Markers (Trade History)
      if (typeof seriesRef.current.setMarkers === 'function') {
        const markers: SeriesMarker<Time>[] = trades.map(t => ({
          time: t.time as Time,
          position: (t.action === ActionType.BUY || t.action === ActionType.COVER) ? 'belowBar' : 'aboveBar',
          color: (t.action === ActionType.BUY || t.action === ActionType.COVER) ? '#10b981' : '#ef4444',
          shape: (t.action === ActionType.BUY || t.action === ActionType.COVER) ? 'arrowUp' : 'arrowDown',
          text: t.action
        }));

        try {
          seriesRef.current.setMarkers(markers);
        } catch (e) {
          // Swallow errors during disposal/resize to prevent app crash
        }
      }

      // Update Indicators
      if (sma5Ref.current) sma5Ref.current.setData(calculateSMA(visibleData, 5));
      if (sma10Ref.current) sma10Ref.current.setData(calculateSMA(visibleData, 10));
      if (sma20Ref.current) sma20Ref.current.setData(calculateSMA(visibleData, 20));
      if (sma60Ref.current) sma60Ref.current.setData(calculateSMA(visibleData, 60));
      if (sma150Ref.current) sma150Ref.current.setData(calculateSMA(visibleData, 150));

      const bb = calculateBollinger(visibleData, 20, 2);
      if (bbUpperRef.current) bbUpperRef.current.setData(bb.upper);
      if (bbLowerRef.current) bbLowerRef.current.setData(bb.lower);
    }
  }, [chartReady, visibleData, trades]);

  // Toggle Visibility
  useEffect(() => {
    if (!chartReady || !priceChartRef.current) return;
    if (sma5Ref.current) sma5Ref.current.applyOptions({ visible: showSMA5 });
    if (sma10Ref.current) sma10Ref.current.applyOptions({ visible: showSMA10 });
    if (sma20Ref.current) sma20Ref.current.applyOptions({ visible: showSMA20 });
    if (sma60Ref.current) sma60Ref.current.applyOptions({ visible: showSMA60 });
    if (sma150Ref.current) sma150Ref.current.applyOptions({ visible: showSMA150 });
    if (bbUpperRef.current) bbUpperRef.current.applyOptions({ visible: showBollinger });
    if (bbLowerRef.current) bbLowerRef.current.applyOptions({ visible: showBollinger });
  }, [chartReady, showSMA5, showSMA10, showSMA20, showSMA60, showSMA150, showBollinger]);

  // Dynamic Crosshair Mode: Free movement in drawing mode, locked to candles otherwise
  useEffect(() => {
    if (!chartReady || !priceChartRef.current) return;

    priceChartRef.current.applyOptions({
      crosshair: {
        mode: isDrawingMode ? 0 : 1, // 0 = Normal (free), 1 = Magnet (locked to bars)
      }
    });
  }, [chartReady, isDrawingMode]);

  // Reset chart visible range when fullData changes (NEW STOCK)
  useEffect(() => {
    if (!chartReady || !priceChartRef.current || !volumeChartRef.current) return;
    if (fullData.length === 0) return;

    // Reset price scale and time scale to fit all content
    setTimeout(() => {
      if (priceChartRef.current && volumeChartRef.current && seriesRef.current && volumeSeriesRef.current) {
        // Reset price scale to auto mode (removes manual zoom)
        priceChartRef.current.priceScale('right').applyOptions({
          autoScale: true,
        });
        volumeChartRef.current.priceScale('right').applyOptions({
          autoScale: true,
        });

        // Fit content to show all data
        priceChartRef.current.timeScale().fitContent();
        volumeChartRef.current.timeScale().fitContent();
      }
    }, 100); // Small delay to ensure data is loaded
  }, [chartReady, fullData]);

  // Manage Drawings & Position Lines
  useEffect(() => {
    if (!chartReady || !seriesRef.current || !priceChartRef.current) return;

    // [新增] 如果目前没有可见数据(正在切换市场),直接返回,不要尝试绘制任何线条
    if (visibleData.length === 0) return;

    const series = seriesRef.current;

    // Clear Old Price Lines
    priceLinesRef.current.forEach(line => {
      try { series.removePriceLine(line); } catch (e) { }
    });
    priceLinesRef.current = [];
    drawingLinesRef.current.forEach(line => {
      try { series.removePriceLine(line); } catch (e) { }
    });
    drawingLinesRef.current = [];

    // Add Avg Entry Price
    if (Math.abs(shares) > 0.0001) {
      const line = series.createPriceLine({
        price: avgEntryPrice,
        color: shares > 0 ? '#10b981' : '#ef4444',
        lineWidth: 2,
        lineStyle: 2,
        axisLabelVisible: true,
        title: 'AVG COST',
      });
      priceLinesRef.current.push(line);
    }

    // Add Pending Orders (using price lines for fast rendering)
    // Clear old order price lines (except the one being dragged)
    orderPriceLinesRef.current.forEach((priceLine, orderId) => {
      // Don't remove the line being dragged
      if (orderId !== draggedOrderIdRef.current) {
        try { series.removePriceLine(priceLine); } catch (e) { }
        orderPriceLinesRef.current.delete(orderId);
      }
    });

    pendingOrders.forEach(order => {
      // Skip the order being dragged (it's updated manually in handleMouseMove)
      if (order.id === draggedOrderIdRef.current) {
        return;
      }

      // Remove old line if exists
      const existingLine = orderPriceLinesRef.current.get(order.id);
      if (existingLine) {
        try { series.removePriceLine(existingLine); } catch (e) { }
      }

      // Create new line
      const line = series.createPriceLine({
        price: order.price,
        color: '#f59e0b',
        lineWidth: 2,
        lineStyle: 1,
        axisLabelVisible: true,
        title: `${order.type} ${order.action}`,
      });
      orderPriceLinesRef.current.set(order.id, line);
    });

    // Add Horizontal Line Drawings (using price lines)
    drawings
      .filter(d => d.type === DrawingType.HORIZONTAL_LINE && d.price !== undefined)
      .forEach(d => {
        const line = series.createPriceLine({
          price: d.price!,
          color: d.color,
          lineWidth: 2,
          lineStyle: 0,
          axisLabelVisible: true,
          title: 'H-LINE',
        });
        drawingLinesRef.current.push(line);
      });

    // Add Fibonacci Drawings (using price lines for levels)
    drawings
      .filter(d => d.type === DrawingType.FIBONACCI && d.point1 && d.point2 && d.levels)
      .forEach(d => {
        const p1Price = d.point1!.price;
        const p2Price = d.point2!.price;
        const diff = p2Price - p1Price;

        d.levels!.forEach((level, idx) => {
          const levelPrice = p1Price + diff * level;
          const labels = ['0%', '23.6%', '38.2%', '50%', '61.8%', '78.6%', '100%'];
          const line = series.createPriceLine({
            price: levelPrice,
            color: d.color,
            lineWidth: 1,
            lineStyle: 2,
            axisLabelVisible: true,
            title: `FIB ${labels[idx]}`,
          });
          drawingLinesRef.current.push(line);
        });
      });

  }, [chartReady, shares, avgEntryPrice, pendingOrders, drawings, visibleData]);

  // Calculate and update drag handle positions for pending orders
  useEffect(() => {
    if (!chartReady || !seriesRef.current || !priceChartContainerRef.current || !priceChartRef.current) return;

    // [新增] 如果没有数据,清空手柄并返回
    if (visibleData.length === 0) {
      setOrderHandles([]);
      return;
    }

    const container = priceChartContainerRef.current;
    const series = seriesRef.current;
    const chart = priceChartRef.current;

    // Function to update handle positions
    const updateHandles = () => {
      const rect = container.getBoundingClientRect();

      const handles = pendingOrders.map(order => {
        const y = series.priceToCoordinate(order.price);
        if (y === null) return null;

        // Position handle on the right edge of the chart (before price scale)
        const x = rect.width - 85; // 85px from right to avoid overlapping price scale

        return {
          id: order.id,
          price: order.price,
          y: y,
          x: x
        };
      }).filter((h): h is { id: string; price: number; y: number; x: number } => h !== null);

      setOrderHandles(handles);
    };

    // Initial update
    updateHandles();

    // Subscribe to crosshair move to detect price scale changes (zoom/pan)
    // This fires frequently, so handles update in real-time during chart interactions
    const handleCrosshairMove = () => {
      // Only update if not currently dragging an order (to avoid interference)
      if (!isDraggingOrderRef.current) {
        updateHandles();
      }
    };

    chart.subscribeCrosshairMove(handleCrosshairMove);

    return () => {
      chart.unsubscribeCrosshairMove(handleCrosshairMove);
    };
  }, [chartReady, pendingOrders, visibleData]); // Update when orders change or chart updates

  // Manage Drawing Primitives (Trend Lines, Rays, Price Ranges)
  useEffect(() => {
    if (!chartReady || !seriesRef.current || !priceChartRef.current) return;

    const chart = priceChartRef.current;
    const series = seriesRef.current;

    console.log('🎨 Primitives Effect triggered:', {
      drawingsCount: drawings.length,
      primitivesCount: primitivesRef.current.size
    });

    // Remove primitives that are no longer in drawings array
    const drawingIds = new Set(drawings.map(d => d.id));
    primitivesRef.current.forEach((primitive, id) => {
      if (!drawingIds.has(id)) {
        console.log('🗑️ Detaching primitive:', id);
        series.detachPrimitive(primitive);
        primitivesRef.current.delete(id);
      }
    });

    // Add or update primitives
    drawings.forEach(drawing => {
      // Skip horizontal lines and fibonacci (handled by price lines)
      if (drawing.type === DrawingType.HORIZONTAL_LINE || drawing.type === DrawingType.FIBONACCI) {
        return;
      }

      // Skip if points are missing
      if (!drawing.point1 || !drawing.point2) return;

      const existingPrimitive = primitivesRef.current.get(drawing.id);

      if (existingPrimitive) {
        // Update existing primitive
        existingPrimitive.updatePoints(
          { time: drawing.point1.time as Time, price: drawing.point1.price },
          { time: drawing.point2.time as Time, price: drawing.point2.price }
        );
        // Request update after modifying points
        existingPrimitive.updateAllViews();
      } else {
        // Create new primitive
        let primitive;
        const p1 = { time: drawing.point1.time as Time, price: drawing.point1.price };
        const p2 = { time: drawing.point2.time as Time, price: drawing.point2.price };
        const options = { lineColor: drawing.color, width: 2 };

        if (drawing.type === DrawingType.TREND_LINE) {
          primitive = new TrendLinePrimitive(chart, series, p1, p2, options);
        } else if (drawing.type === DrawingType.RAY) {
          primitive = new RayPrimitive(chart, series, p1, p2, options);
        } else if (drawing.type === DrawingType.PRICE_RANGE) {
          primitive = new PriceRangePrimitive(chart, series, p1, p2, options);
        }

        if (primitive) {
          console.log('✨ Attaching new primitive:', drawing.type, drawing.id);
          series.attachPrimitive(primitive);
          primitivesRef.current.set(drawing.id, primitive);
        }
      }
    });

    // Note: Primitives automatically redraw when the chart updates
    // No need to manually trigger redraw

  }, [chartReady, drawings]);

  // Manage Preview Line for Drawing Mode
  useEffect(() => {
    if (!chartReady || !seriesRef.current || !priceChartRef.current) return;

    const series = seriesRef.current;
    const chart = priceChartRef.current;

    // Remove existing preview primitive
    if (previewPrimitiveRef.current) {
      try {
        series.detachPrimitive(previewPrimitiveRef.current);
      } catch (e) {
        // Swallow errors during cleanup
      }
      previewPrimitiveRef.current = null;
    }

    // Show preview line when drawing (after first point is placed)
    if (isDrawingMode && drawingTempPoint && drawingPreviewPoint) {
      const p1 = { time: drawingTempPoint.time as Time, price: drawingTempPoint.price };
      const p2 = { time: drawingPreviewPoint.time as Time, price: drawingPreviewPoint.price };

      // Create preview primitive with dashed line
      const previewPrimitive = new PreviewLinePrimitive(chart, series, p1, p2, {
        lineColor: 'rgba(59, 130, 246, 0.7)', // Blue with 70% opacity
        width: 2
      });

      series.attachPrimitive(previewPrimitive);
      previewPrimitiveRef.current = previewPrimitive;
    }

  }, [chartReady, isDrawingMode, drawingTempPoint, drawingPreviewPoint]);

  /* OLD SVG IMPLEMENTATION - REMOVED IN FAVOR OF PRIMITIVES API
  // Render SVG Drawings (Trend Lines, Rays, Price Ranges) - OLD IMPLEMENTATION
  // Separate effect to handle chart updates - OLD IMPLEMENTATION
  // Both effects have been replaced by the Primitives API implementation above.
  // Primitives automatically handle coordinate updates and redrawing when the chart scrolls/zooms.
  */

  return (
    <div
      className={`
        ${isFullscreen ? 'fixed inset-0 z-[100] bg-slate-950' : 'h-full relative'}
        group
        ${isDrawingMode ? 'cursor-crosshair' : ''}
        ${isDraggingOrder ? 'cursor-grabbing' : ''}
      `.trim().replace(/\s+/g, ' ')}
    >
      {/* Price Chart (80% height) */}
      <div ref={priceChartContainerRef} className="w-full h-[80%] border-b border-slate-800 relative" />

      {/* Volume Chart (20% height) */}
      <div ref={volumeChartContainerRef} className="w-full h-[20%]" />

      {/* OHLC Tooltip */}
      <OHLCTooltip data={tooltipData} mode={userSettings.tooltipMode} ticker="Stock" />

      {/* Magnet Snap Indicator */}
      {snapInfo && isDrawingMode && (
        <div className="absolute top-4 left-1/2 transform -translate-x-1/2 bg-blue-600/90 text-white px-3 py-1.5 rounded-full text-xs font-bold shadow-lg flex items-center gap-1.5 animate-pulse pointer-events-none z-50">
          <Magnet className="w-3.5 h-3.5" />
          <span>Snapped to {snapInfo.type.toUpperCase()}: ${formatPrice(snapInfo.price)}</span>
        </div>
      )}

      {/* Fullscreen Toggle Button */}
      <button
        onClick={actions.toggleFullscreen}
        className="absolute bottom-2 right-2 z-[60] p-1.5 bg-slate-800/50 hover:bg-slate-700/80 backdrop-blur rounded border border-slate-700/50 hover:border-slate-600 transition-all opacity-50 hover:opacity-100 group/btn"
        title={isFullscreen ? "Exit Fullscreen (ESC)" : "Fullscreen"}
      >
        {isFullscreen ? <Minimize2 className="w-3.5 h-3.5 text-slate-400 group-hover/btn:text-white" /> : <Maximize2 className="w-3.5 h-3.5 text-slate-400 group-hover/btn:text-white" />}
      </button>

      {/* Order Drag Handles */}
      {!isDrawingMode && orderHandles.map(handle => {
        const isHovered = hoveredHandleId === handle.id;
        const isDragging = isDraggingOrder && draggedOrderIdRef.current === handle.id;

        return (
          <div
            key={handle.id}
            style={{
              position: 'absolute',
              left: `${handle.x}px`,
              top: `${handle.y}px`,
              transform: 'translate(-50%, -50%)',
              zIndex: 40,
            }}
            onMouseEnter={() => setHoveredHandleId(handle.id)}
            onMouseLeave={() => !isDraggingOrder && setHoveredHandleId(null)}
            onMouseDown={(e) => {
              e.preventDefault();
              e.stopPropagation();
              console.log('🎯 Starting drag from handle:', handle.id);

              // Disable chart scrolling during drag
              if (priceChartRef.current) {
                priceChartRef.current.applyOptions({
                  handleScroll: { mouseWheel: false, pressedMouseMove: false }
                });
              }

              isDraggingOrderRef.current = true;
              draggedOrderIdRef.current = handle.id;
              draggedOrderPriceRef.current = handle.price;
              dragStartYRef.current = e.clientY;
              setIsDraggingOrder(true);
            }}
            title="Drag to adjust order price"
            className="cursor-ns-resize group/handle"
          >
            {/* Simple Up/Down Arrows */}
            <div className={`
              flex flex-col items-center justify-center
              transition-all duration-150
              ${isDragging
                ? 'text-blue-400 scale-125'
                : isHovered
                ? 'text-amber-400 scale-110'
                : 'text-amber-500/70'
              }
            `}>
              {/* Up Arrow */}
              <svg width="12" height="6" viewBox="0 0 12 6" fill="currentColor">
                <path d="M6 0L12 6H0L6 0Z" />
              </svg>
              {/* Down Arrow */}
              <svg width="12" height="6" viewBox="0 0 12 6" fill="currentColor">
                <path d="M6 6L0 0H12L6 6Z" />
              </svg>
            </div>

            {/* Tooltip */}
            {isHovered && !isDragging && (
              <div className="absolute left-full ml-2 top-1/2 -translate-y-1/2 bg-slate-900/95 text-white px-2 py-1 rounded text-xs whitespace-nowrap pointer-events-none shadow-lg border border-amber-500/30">
                Drag to adjust price
              </div>
            )}

            {/* Price label during drag */}
            {isDragging && draggedOrderPriceRef.current && (
              <div className="absolute right-full mr-2 top-1/2 -translate-y-1/2 bg-blue-500 text-white px-2 py-1 rounded-md text-xs font-bold whitespace-nowrap pointer-events-none shadow-lg animate-pulse">
                ${formatPrice(draggedOrderPriceRef.current)}
              </div>
            )}
          </div>
        );
      })}

      {isDrawingMode && (
        <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 bg-blue-600/90 text-white px-4 py-2 rounded-full text-sm font-bold shadow-xl pointer-events-none animate-pulse">
          {currentDrawingType === DrawingType.HORIZONTAL_LINE && 'Click chart to place Horizontal Line'}
          {currentDrawingType === DrawingType.TREND_LINE && (drawingTempPoint ? 'Click second point for Trend Line' : 'Click first point for Trend Line')}
          {currentDrawingType === DrawingType.RAY && (drawingTempPoint ? 'Click second point for Ray direction' : 'Click start point for Ray')}
          {currentDrawingType === DrawingType.FIBONACCI && (drawingTempPoint ? 'Click second point for Fibonacci' : 'Click first point for Fibonacci')}
          {currentDrawingType === DrawingType.PRICE_RANGE && (drawingTempPoint ? 'Click second point to measure' : 'Click first point to measure')}
        </div>
      )}
    </div>
  );
};
