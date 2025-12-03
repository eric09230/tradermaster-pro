
import React, { useEffect, useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useGameStore } from '../store/gameStore';
import { HelpCircle, X, TrendingUp, Zap, Percent, Ruler, Magnet, ChevronDown, ChevronUp, Shield } from 'lucide-react';
import { OrderType, ActionType, CONSTANTS, DrawingType } from '../types';
import { formatPrice } from '../utils/format';
import { StrategyPanel } from './StrategyPanel';
import { InsufficientFundsModal } from './InsufficientFundsModal';
import { ShortAdjustmentModal } from './ShortAdjustmentModal';
import { LeverageWarningModal } from './LeverageWarningModal';
import { ShortOptimizationModal } from './ShortOptimizationModal';

export const RightPanel: React.FC = () => {
  console.log('🎛️ RightPanel: Component is rendering');

  const {
    actions, shares, cash, fullData, currentIndex,
    avgEntryPrice, pendingOrders,
    isDrawingMode, currentDrawingType, drawingTempPoint, drawings, userSettings,
    showSMA5, showSMA10, showSMA20, showSMA60, showSMA150, showBollinger,
    strategySettings, currentStock
  } = useGameStore();

  const currentPrice = fullData[currentIndex]?.close || 0;

  // Local State
  const [orderType, setOrderType] = useState<OrderType>(OrderType.MARKET);
  const [inputPrice, setInputPrice] = useState<string>('');
  const [buySliderPercent, setBuySliderPercent] = useState<number>(0);
  const [sellSliderPercent, setSellSliderPercent] = useState<number>(0);
  const [buyAmount, setBuyAmount] = useState<string>('');
  const [sellShares, setSellShares] = useState<string>('');

  const [showOrderTooltip, setShowOrderTooltip] = useState<boolean>(false);
  const [showFeesTooltip, setShowFeesTooltip] = useState<boolean>(false);
  const orderHelpIconRef = useRef<HTMLDivElement>(null);
  const feesHelpIconRef = useRef<HTMLDivElement>(null);
  const [orderTooltipPosition, setOrderTooltipPosition] = useState({ top: 0, left: 0 });
  const [feesTooltipPosition, setFeesTooltipPosition] = useState({ top: 0, left: 0 });

  // Collapsible sections
  const [drawingToolsExpanded, setDrawingToolsExpanded] = useState(false);
  const [indicatorsExpanded, setIndicatorsExpanded] = useState(false);
  const [ordersExpanded, setOrdersExpanded] = useState(false);
  const [showStrategyPanel, setShowStrategyPanel] = useState(false);

  // Fund checking modals
  const [showInsufficientFunds, setShowInsufficientFunds] = useState(false);
  const [showShortAdjustment, setShowShortAdjustment] = useState(false);
  const [showLeverageWarning, setShowLeverageWarning] = useState(false);
  const [showShortOptimization, setShowShortOptimization] = useState(false);
  const [pendingOrderData, setPendingOrderData] = useState<{
    action: ActionType;
    shares: number;
    adjustedShares?: number;
  } | null>(null);
  const [pendingLeverageOrder, setPendingLeverageOrder] = useState<{
    action: ActionType;
    shares: number;
    price: number;
  } | null>(null);
  const [shortOptimizationData, setShortOptimizationData] = useState<{
    currentAmount: number;
    maxAmount: number;
    currentShares: number;
    maxShares: number;
  } | null>(null);

  // Reset inputs when switching stocks
  useEffect(() => {
    setInputPrice('');
    setBuyAmount('');
    setSellShares('');
    setBuySliderPercent(0);
    setSellSliderPercent(0);
  }, [fullData]);

  // Buy Slider Logic
  // ✅ 修正：使用做多的最大購買力（更保守），確保 BUY 和 SHORT 都能使用
  // 100% 滑桿 = 最大做多金額 ≈ $99,900 (當現金 = $100,000)
  const handleBuySliderChange = (val: number) => {
    setBuySliderPercent(val);
    // 計算最大做多金額（現金 / (1 + 手續費率)），並預留 0.01% 避免浮點數誤差
    const maxBuyValue = cash / (1 + CONSTANTS.COMMISSION_RATE) * 0.9999;
    const amountToSpend = maxBuyValue * (val / 100);
    setBuyAmount(Math.floor(amountToSpend).toString());
  };

  const handleBuyAmountChange = (val: string) => {
    setBuyAmount(val);
    setBuySliderPercent(0);
  };

  // Sell Slider Logic
  const handleSellSliderChange = (val: number) => {
    setSellSliderPercent(val);
    const absShares = Math.abs(shares);
    const sharesToSell = Math.floor(absShares * (val / 100));
    setSellShares(sharesToSell.toString());
  };

  const handleSellSharesChange = (val: string) => {
    setSellShares(val);
    setSellSliderPercent(0);
  };

  // Calculations
  const targetPrice = orderType === OrderType.MARKET ? currentPrice : (parseFloat(inputPrice) || 0);
  const buyAmountValue = parseFloat(buyAmount) || 0;
  const buyShares = targetPrice > 0 ? Math.floor(buyAmountValue / targetPrice) : 0;
  const buyEstimatedCost = buyShares * targetPrice;

  // 分別計算做多和做空的資金檢查
  const canAffordBuy = cash >= buyEstimatedCost * (1 + CONSTANTS.COMMISSION_RATE); // BUY: 100% cost + commission
  const canAffordShort = cash >= buyEstimatedCost * (0.5 + CONSTANTS.COMMISSION_RATE); // SHORT: 50% margin + commission

  const sellSharesValue = parseInt(sellShares) || 0;

  const hasLong = shares > 0.0001;
  const hasShort = shares < -0.0001;
  const hasPosition = Math.abs(shares) > 0.0001;

  const unrealizedPnL = hasPosition ? (currentPrice - avgEntryPrice) * shares : 0;
  const unrealizedPnLPercent = avgEntryPrice > 0 ? (unrealizedPnL / (avgEntryPrice * Math.abs(shares))) * 100 : 0;

  // Calculate Margin Level for display
  const equity = hasPosition
    ? (shares > 0
        // 做多：现金 + 股票市值
        ? cash + shares * currentPrice
        // 做空：现金 + 释放保证金(150%成本) - 买回成本(市值)
        : cash + (avgEntryPrice * Math.abs(shares) * 1.5) - (currentPrice * Math.abs(shares)))
    : cash;
  const positionValueCalc = Math.abs(shares) * currentPrice;
  const marginLevel = positionValueCalc > 0 ? equity / positionValueCalc : 0;
  const marginLevelPercent = marginLevel * 100;

  // Determine threshold and color
  const isLong = shares > 0;
  const threshold = isLong ? CONSTANTS.MAINTENANCE_MARGIN_LONG : CONSTANTS.MAINTENANCE_MARGIN_SHORT;
  const thresholdPercent = threshold * 100;

  // Color coding for margin level
  const isHealthy = marginLevelPercent >= thresholdPercent * 1.5; // > 150% of threshold (safe)
  const isWarning = marginLevelPercent >= thresholdPercent && marginLevelPercent < thresholdPercent * 1.5; // between threshold and 150%
  const isDanger = marginLevelPercent < thresholdPercent; // below threshold

  const marginColor = hasPosition
    ? (isHealthy ? 'text-emerald-400' : isWarning ? 'text-yellow-400' : 'text-rose-400')
    : 'text-slate-400';

  // Update Order Type tooltip position with smart positioning
  useEffect(() => {
    if (showOrderTooltip && orderHelpIconRef.current) {
      const rect = orderHelpIconRef.current.getBoundingClientRect();
      const tooltipHeight = 320;
      const tooltipWidth = 384;

      const fitsAbove = rect.top > tooltipHeight + 20;
      const fitsLeft = rect.left > tooltipWidth + 20;

      if (fitsAbove) {
        setOrderTooltipPosition({
          top: rect.top - tooltipHeight - 10,
          left: Math.max(10, rect.left - tooltipWidth + 50)
        });
      } else if (fitsLeft) {
        setOrderTooltipPosition({
          top: Math.max(10, rect.top - tooltipHeight / 2),
          left: rect.left - tooltipWidth - 10
        });
      } else {
        setOrderTooltipPosition({
          top: rect.bottom + 10,
          left: Math.max(10, rect.left - tooltipWidth / 2)
        });
      }
    }
  }, [showOrderTooltip]);

  // Update Fees tooltip position
  useEffect(() => {
    if (showFeesTooltip && feesHelpIconRef.current) {
      const rect = feesHelpIconRef.current.getBoundingClientRect();
      const tooltipHeight = 200;
      const tooltipWidth = 320;

      const fitsAbove = rect.top > tooltipHeight + 20;
      const fitsLeft = rect.left > tooltipWidth + 20;

      if (fitsAbove) {
        setFeesTooltipPosition({
          top: rect.top - tooltipHeight - 10,
          left: Math.max(10, rect.left - tooltipWidth + 50)
        });
      } else if (fitsLeft) {
        setFeesTooltipPosition({
          top: Math.max(10, rect.top - tooltipHeight / 2),
          left: rect.left - tooltipWidth - 10
        });
      } else {
        setFeesTooltipPosition({
          top: rect.bottom + 10,
          left: Math.max(10, rect.left - tooltipWidth / 2)
        });
      }
    }
  }, [showFeesTooltip]);

  const handleBuyOrder = (action: ActionType) => {
    if (buyShares <= 0) return;

    const tradeValue = buyShares * targetPrice;
    const commission = tradeValue * CONSTANTS.COMMISSION_RATE;

    // ✅ 新增：槓桿檢查邏輯
    // 如果訂單價值 > 現金 (代表使用了槓桿)，跳出警告視窗
    if (tradeValue > cash) {
      setPendingLeverageOrder({ action, shares: buyShares, price: targetPrice });
      setShowLeverageWarning(true);
      return; // 中斷下單流程，等待使用者確認
    }

    // Check for BUY (Long)
    if (action === ActionType.BUY) {
      const requiredCash = tradeValue + commission;
      if (cash < requiredCash) {
        // Insufficient funds for long
        setPendingOrderData({ action, shares: buyShares });
        setShowInsufficientFunds(true);
        return;
      }
      // Sufficient funds, execute order
      actions.placeOrder(action, orderType, buyShares, targetPrice);
      setBuyAmount('');
      setBuySliderPercent(0);
    }
    // Check for SHORT
    else if (action === ActionType.SHORT) {
      // ✅ 修正邏輯：做空只需支付 50% 額外保證金 + 手續費
      // 另外 100% 來自賣出股票的收益（被鎖定）
      const marginRequired = tradeValue * 0.5;
      const requiredCash = marginRequired + commission;

      // 最大做空能力 = 現金 / (50% 保證金 + 手續費率)
      // 例如 $100,000 / 0.501 = ~$199,600 做空額度
      const maxShortValue = cash / (0.5 + CONSTANTS.COMMISSION_RATE) * 0.9999;
      const maxShortShares = Math.floor(maxShortValue / targetPrice);

      // ✅ 智能提示：如果當前金額低於最大做空能力的 85%，詢問是否調整
      const isDismissed = localStorage.getItem('shortOptimizationDismissed') === 'true';
      if (!isDismissed && tradeValue < maxShortValue * 0.85 && maxShortShares > buyShares) {
        setShortOptimizationData({
          currentAmount: tradeValue,
          maxAmount: maxShortValue,
          currentShares: buyShares,
          maxShares: maxShortShares
        });
        setShowShortOptimization(true);
        return;
      }

      if (cash < requiredCash) {
        // Check if we can afford any short at all
        if (maxShortValue >= targetPrice) {
          // Can afford some, calculate adjusted shares
          const adjustedShares = maxShortShares;
          setPendingOrderData({ action, shares: buyShares, adjustedShares });
          setShowShortAdjustment(true);
        } else {
          // Can't afford even 1 share
          setPendingOrderData({ action, shares: buyShares });
          setShowInsufficientFunds(true);
        }
        return;
      }
      // Sufficient funds, execute order
      actions.placeOrder(action, orderType, buyShares, targetPrice);
      setBuyAmount('');
      setBuySliderPercent(0);
    }
  };

  const handleConfirmAdjustedShort = () => {
    if (!pendingOrderData || !pendingOrderData.adjustedShares) return;

    // Execute with adjusted shares
    actions.placeOrder(ActionType.SHORT, orderType, pendingOrderData.adjustedShares, targetPrice);

    // Clean up
    setShowShortAdjustment(false);
    setPendingOrderData(null);
    setBuyAmount('');
    setBuySliderPercent(0);
  };

  const handleConfirmLeverageOrder = () => {
    if (!pendingLeverageOrder) return;

    const { action, shares, price } = pendingLeverageOrder;
    const tradeValue = shares * price;
    const commission = tradeValue * CONSTANTS.COMMISSION_RATE;

    // 使用者已確認使用槓桿，執行實際下單邏輯
    if (action === ActionType.BUY) {
      const requiredCash = tradeValue + commission;
      if (cash < requiredCash) {
        // 雖然用了槓桿，但現金還是不夠支付全部成本 (BUY 需要 100% + 手續費)
        // 顯示資金不足 Modal
        setShowLeverageWarning(false);
        setPendingLeverageOrder(null);
        setPendingOrderData({ action, shares });
        setShowInsufficientFunds(true);
        return;
      }
      // 執行下單
      actions.placeOrder(action, orderType, shares, price);
    } else if (action === ActionType.SHORT) {
      const marginRequired = tradeValue * 0.5;
      const requiredCash = marginRequired + commission;
      const maxShortValue = cash / (0.5 + CONSTANTS.COMMISSION_RATE);

      if (cash < requiredCash) {
        // 檢查是否能負擔部分做空
        if (maxShortValue >= price) {
          // 可以負擔部分，顯示調整 Modal
          setShowLeverageWarning(false);
          setPendingLeverageOrder(null);
          const adjustedShares = Math.floor(maxShortValue / price);
          setPendingOrderData({ action, shares, adjustedShares });
          setShowShortAdjustment(true);
          return;
        } else {
          // 連一股都買不起，顯示資金不足 Modal
          setShowLeverageWarning(false);
          setPendingLeverageOrder(null);
          setPendingOrderData({ action, shares });
          setShowInsufficientFunds(true);
          return;
        }
      }
      // 執行下單
      actions.placeOrder(action, orderType, shares, price);
    }

    // 重置狀態
    setShowLeverageWarning(false);
    setPendingLeverageOrder(null);
    setBuyAmount('');
    setBuySliderPercent(0);
  };

  const handleSellOrder = (action: ActionType) => {
    if (sellSharesValue <= 0) return;
    actions.placeOrder(action, orderType, sellSharesValue, targetPrice);
    setSellShares('');
    setSellSliderPercent(0);
  };

  // Handle Short Optimization Modal callbacks
  const handleUseCurrentShortAmount = () => {
    if (!shortOptimizationData) return;

    // Execute with current amount
    actions.placeOrder(ActionType.SHORT, orderType, shortOptimizationData.currentShares, targetPrice);

    // Clean up
    setShowShortOptimization(false);
    setShortOptimizationData(null);
    setBuyAmount('');
    setBuySliderPercent(0);
  };

  const handleUseMaxShortAmount = () => {
    if (!shortOptimizationData) return;

    // Execute with max amount
    actions.placeOrder(ActionType.SHORT, orderType, shortOptimizationData.maxShares, targetPrice);

    // Clean up
    setShowShortOptimization(false);
    setShortOptimizationData(null);
    setBuyAmount('');
    setBuySliderPercent(0);
  };

  return (
    <div className="w-[25%] min-w-[300px] max-w-[500px] bg-slate-900 flex flex-col flex-shrink-0 overflow-y-auto border-l border-slate-800">

      {/* 1. Order Type Section */}
      <div className="border-b border-slate-800 p-3 space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1">
            <label className="text-[9px] uppercase text-slate-500 font-bold">Order Type</label>
            <div
              ref={orderHelpIconRef}
              onMouseEnter={() => setShowOrderTooltip(true)}
              onMouseLeave={() => setShowOrderTooltip(false)}
            >
              <HelpCircle className="w-3 h-3 text-slate-500 hover:text-blue-400 cursor-help transition-colors" />
            </div>
          </div>

          {/* Strategy Button */}
          <button
            onClick={() => setShowStrategyPanel(true)}
            className={`flex items-center gap-1.5 px-2 py-1 rounded-lg border transition-all ${
              strategySettings.isActive
                ? 'bg-indigo-500/10 border-indigo-500/30 text-indigo-400 shadow-[0_0_10px_-3px_rgba(99,102,241,0.3)]'
                : 'bg-slate-800/50 border-transparent text-slate-500 hover:text-slate-300'
            }`}
            title="Configure Auto-Trade Strategy"
          >
            <Shield className="w-3 h-3" />
            <span className="text-[9px] font-bold uppercase">
              {strategySettings.isActive ? 'Strategy ON' : 'Strategy'}
            </span>
          </button>
        </div>

        <div className="flex gap-1">
          {[OrderType.MARKET, OrderType.LIMIT, OrderType.STOP].map(t => (
            <button
              key={t}
              onClick={() => setOrderType(t)}
              className={`flex-1 py-1.5 text-[10px] font-bold rounded transition-all ${orderType === t
                  ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/30'
                  : 'bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700'
                }`}
            >
              {t}
            </button>
          ))}
        </div>

        {/* Price Input */}
        <div className="relative">
          <label className="text-[8px] uppercase text-slate-500 font-bold">Price</label>
          <div className="relative mt-0.5">
            <span className="absolute left-2 top-1.5 text-slate-400 text-[10px]">$</span>
            <input
              type="number"
              disabled={orderType === OrderType.MARKET}
              value={orderType === OrderType.MARKET ? formatPrice(currentPrice) : inputPrice}
              onChange={(e) => setInputPrice(e.target.value)}
              className={`w-full bg-slate-800 border border-slate-700 rounded p-1.5 pl-5 text-[11px] font-mono focus:outline-none focus:border-blue-500 transition-colors ${orderType === OrderType.MARKET ? 'text-slate-500' : 'text-white'}`}
              placeholder="Market"
            />
          </div>
        </div>
      </div>

      {/* 2. BUY / SHORT Section */}
      <div className="border-b border-slate-800 p-3 space-y-2">
        <div className="flex items-center gap-1">
          <div className="text-[10px] uppercase text-emerald-400 font-bold">
            {hasShort ? 'ADD SHORT' : hasLong ? 'ADD LONG' : 'BUY / SHORT'}
          </div>
          <div
            ref={feesHelpIconRef}
            onMouseEnter={() => setShowFeesTooltip(true)}
            onMouseLeave={() => setShowFeesTooltip(false)}
          >
            <HelpCircle className="w-3 h-3 text-slate-500 hover:text-emerald-400 cursor-help transition-colors" />
          </div>
        </div>

        {/* Buying Power Info */}
        <div className="bg-slate-800/50 rounded p-2 space-y-1 text-[9px]">
          <div className="flex justify-between">
            <span className="text-slate-400">現金:</span>
            <span className="text-white font-mono">${cash.toFixed(0)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">最大多單:</span>
            <span className="text-emerald-400 font-mono">${(cash / 1.001).toFixed(0)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">最大空單:</span>
            <span className="text-amber-400 font-mono">${(cash / 0.501).toFixed(0)}</span>
          </div>
        </div>

        {/* Buying Power Slider */}
        <div className="space-y-1">
          <div className="flex justify-between text-[8px] text-slate-400 font-bold uppercase">
            <span>Buying Power</span>
            <span>{buySliderPercent}%</span>
          </div>
          <input
            type="range"
            min="0"
            max="100"
            step="1"
            value={buySliderPercent}
            onChange={(e) => handleBuySliderChange(parseInt(e.target.value))}
            className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3.5 [&::-webkit-slider-thumb]:h-3.5 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-emerald-400"
          />
          <div className="flex justify-between px-0.5">
            {[0, 25, 50, 75, 100].map(p => (
              <button
                key={p}
                onClick={() => handleBuySliderChange(p)}
                className="text-[8px] text-slate-600 hover:text-emerald-400 font-mono"
              >
                {p}%
              </button>
            ))}
          </div>
        </div>

        {/* Amount Input */}
        <div className="relative">
          <span className="absolute left-2 top-1.5 text-slate-400 text-[10px]">$</span>
          <input
            type="number"
            value={buyAmount}
            onChange={(e) => handleBuyAmountChange(e.target.value)}
            className="w-full bg-slate-800 border border-slate-700 rounded p-1.5 pl-5 pr-14 text-[10px] font-mono text-white focus:outline-none focus:border-emerald-500"
            placeholder="0"
          />
          <div className="absolute right-2 top-1.5 text-[8px] text-slate-500">~{buyShares}sh</div>
        </div>

        {/* Buy / Short Buttons */}
        <div className="flex gap-1">
          <button
            onClick={() => handleBuyOrder(ActionType.BUY)}
            disabled={!buyShares || !canAffordBuy}
            className="flex-1 py-2 rounded text-white font-bold text-[10px] tracking-wide shadow-lg disabled:opacity-50 disabled:bg-slate-800 bg-emerald-600 hover:bg-emerald-500 transition-all"
          >
            BUY
          </button>
          <button
            onClick={() => handleBuyOrder(ActionType.SHORT)}
            disabled={!buyShares || !canAffordShort}
            className="flex-1 py-2 rounded text-white font-bold text-[10px] tracking-wide shadow-lg disabled:opacity-50 disabled:bg-slate-800 bg-amber-600 hover:bg-amber-500 transition-all"
          >
            SHORT
          </button>
        </div>
      </div>

      {/* 3. Position Panel (Dynamic - when has position) */}
      {hasPosition && (
        <div className="border-b border-slate-800 p-3 space-y-2 bg-slate-800/30">
          <div className="text-[10px] uppercase text-rose-400 font-bold">
            {hasLong ? 'CLOSE LONG' : 'CLOSE SHORT'}
          </div>

          {/* Position Info */}
          <div className="bg-slate-900/50 rounded p-2 space-y-1 text-[9px]">
            <div className="flex justify-between">
              <span className="text-slate-400">Position:</span>
              <span className="text-white font-mono">{Math.abs(shares).toFixed(0)} sh</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">Avg Entry:</span>
              <span className="text-white font-mono">${formatPrice(avgEntryPrice)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">P&L:</span>
              <span className={`font-mono font-bold ${unrealizedPnL >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                ${unrealizedPnL.toFixed(0)} ({unrealizedPnLPercent >= 0 ? '+' : ''}{unrealizedPnLPercent.toFixed(1)}%)
              </span>
            </div>
            <div className="flex justify-between border-t border-slate-800 pt-1 mt-1">
              <span className="text-slate-400">Margin Level:</span>
              <span className={`font-mono font-bold ${marginColor}`}>
                {marginLevelPercent.toFixed(1)}% {isDanger && '⚠️'}
              </span>
            </div>
            <div className="text-[8px] text-slate-500 text-right">
              Min: {thresholdPercent.toFixed(0)}% ({isLong ? 'Long' : 'Short'})
            </div>
          </div>

          {/* Position Slider */}
          <div className="space-y-1">
            <div className="flex justify-between text-[8px] text-slate-400 font-bold uppercase">
              <span>Position</span>
              <span>{sellSliderPercent}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="100"
              step="1"
              value={sellSliderPercent}
              onChange={(e) => handleSellSliderChange(parseInt(e.target.value))}
              className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-3.5 [&::-webkit-slider-thumb]:h-3.5 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-rose-400"
            />
            <div className="flex justify-between px-0.5">
              {[0, 25, 50, 75, 100].map(p => (
                <button
                  key={p}
                  onClick={() => handleSellSliderChange(p)}
                  className="text-[8px] text-slate-600 hover:text-rose-400 font-mono"
                >
                  {p}%
                </button>
              ))}
            </div>
          </div>

          {/* Shares Input */}
          <div className="relative">
            <input
              type="number"
              value={sellShares}
              onChange={(e) => handleSellSharesChange(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded p-1.5 pr-8 text-[10px] font-mono text-white focus:outline-none focus:border-rose-500"
              placeholder="0"
            />
            <div className="absolute right-2 top-1.5 text-[8px] text-slate-500">sh</div>
          </div>

          {/* Sell / Cover Button */}
          <button
            onClick={() => handleSellOrder(hasLong ? ActionType.SELL : ActionType.COVER)}
            disabled={!sellSharesValue || sellSharesValue > Math.abs(shares)}
            className="w-full py-2 rounded text-white font-bold text-[10px] tracking-wide shadow-lg disabled:opacity-50 disabled:bg-slate-800 bg-rose-600 hover:bg-rose-500 transition-all"
          >
            {hasLong ? 'SELL' : 'COVER'}
          </button>
        </div>
      )}

      {/* 5. Drawing Tools (Collapsible) */}
      <div className="border-b border-slate-800">
        <button
          onClick={() => setDrawingToolsExpanded(!drawingToolsExpanded)}
          className="w-full px-3 py-2 flex items-center justify-between hover:bg-slate-800/50 transition-colors"
        >
          <span className="text-[9px] text-slate-400 font-bold uppercase">Drawing Tools</span>
          {drawingToolsExpanded ? <ChevronUp className="w-3 h-3 text-slate-500" /> : <ChevronDown className="w-3 h-3 text-slate-500" />}
        </button>

        {drawingToolsExpanded && (
          <div className="px-3 pb-3 space-y-2">
            <div className="grid grid-cols-3 gap-1">
              <DrawingToolButton
                icon={<div className="w-3 h-0.5 bg-current" />}
                active={isDrawingMode && currentDrawingType === DrawingType.HORIZONTAL_LINE}
                onClick={() => actions.setDrawingType(DrawingType.HORIZONTAL_LINE)}
                title="Horizontal Line"
              />
              <DrawingToolButton
                icon={<TrendingUp className="w-3 h-3" />}
                active={isDrawingMode && currentDrawingType === DrawingType.TREND_LINE}
                onClick={() => actions.setDrawingType(DrawingType.TREND_LINE)}
                title="Trend Line"
              />
              <DrawingToolButton
                icon={<Zap className="w-3 h-3" />}
                active={isDrawingMode && currentDrawingType === DrawingType.RAY}
                onClick={() => actions.setDrawingType(DrawingType.RAY)}
                title="Ray"
              />
              <DrawingToolButton
                icon={<Percent className="w-3 h-3" />}
                active={isDrawingMode && currentDrawingType === DrawingType.FIBONACCI}
                onClick={() => actions.setDrawingType(DrawingType.FIBONACCI)}
                title="Fibonacci"
              />
              <DrawingToolButton
                icon={<Ruler className="w-3 h-3" />}
                active={isDrawingMode && currentDrawingType === DrawingType.PRICE_RANGE}
                onClick={() => actions.setDrawingType(DrawingType.PRICE_RANGE)}
                title="Price Range"
              />
              {(drawings.length > 0 || isDrawingMode) && (
                <button
                  onClick={() => {
                    if (isDrawingMode) {
                      actions.cancelDrawing();
                    } else {
                      drawings.forEach(d => actions.removeDrawing(d.id));
                    }
                  }}
                  className="p-1 rounded text-rose-400 hover:text-rose-200 hover:bg-rose-900/30 transition-colors"
                  title={isDrawingMode ? "Cancel" : "Clear All"}
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            {/* Magnet Toggle */}
            <button
              onClick={actions.toggleMagnet}
              className={`w-full p-1.5 rounded transition-all flex items-center justify-center gap-1.5 text-[9px] font-bold ${userSettings.magnetEnabled
                  ? 'bg-blue-600 text-white hover:bg-blue-700'
                  : 'bg-slate-700 text-slate-400 hover:bg-slate-600'
                }`}
            >
              <Magnet className="w-3 h-3" />
              <span>MAGNET {userSettings.magnetEnabled ? 'ON' : 'OFF'}</span>
            </button>
          </div>
        )}
      </div>

      {/* 6. Indicators (Collapsible) */}
      <div className="border-b border-slate-800">
        <button
          onClick={() => setIndicatorsExpanded(!indicatorsExpanded)}
          className="w-full px-3 py-2 flex items-center justify-between hover:bg-slate-800/50 transition-colors"
        >
          <span className="text-[9px] text-slate-400 font-bold uppercase">Indicators</span>
          {indicatorsExpanded ? <ChevronUp className="w-3 h-3 text-slate-500" /> : <ChevronDown className="w-3 h-3 text-slate-500" />}
        </button>

        {indicatorsExpanded && (
          <div className="px-3 pb-3">
            <div className="grid grid-cols-2 gap-1">
              <IndicatorToggle label="SMA 5" active={showSMA5} onClick={actions.toggleSMA5} color="bg-pink-500" />
              <IndicatorToggle label="SMA 10" active={showSMA10} onClick={actions.toggleSMA10} color="bg-purple-500" />
              <IndicatorToggle label="SMA 20" active={showSMA20} onClick={actions.toggleSMA20} color="bg-amber-500" />
              <IndicatorToggle label="SMA 60" active={showSMA60} onClick={actions.toggleSMA60} color="bg-blue-600" />
              <IndicatorToggle label="SMA 150" active={showSMA150} onClick={actions.toggleSMA150} color="bg-emerald-500" />
              <IndicatorToggle label="B.Bands" active={showBollinger} onClick={actions.toggleBollinger} color="bg-cyan-500" />
            </div>
          </div>
        )}
      </div>

      {/* 7. Pending Orders (Collapsible - only when present) */}
      {pendingOrders.length > 0 && (
        <div className="border-b border-slate-800">
          <button
            onClick={() => setOrdersExpanded(!ordersExpanded)}
            className="w-full px-3 py-2 flex items-center justify-between hover:bg-slate-800/50 transition-colors"
          >
            <span className="text-[9px] text-slate-400 font-bold uppercase">
              Pending Orders ({pendingOrders.length})
            </span>
            {ordersExpanded ? <ChevronUp className="w-3 h-3 text-slate-500" /> : <ChevronDown className="w-3 h-3 text-slate-500" />}
          </button>

          {ordersExpanded && (
            <div className="px-3 pb-3 space-y-1 max-h-32 overflow-y-auto">
              {pendingOrders.map(order => (
                <div
                  key={order.id}
                  className="flex items-center justify-between bg-slate-900/50 rounded p-1.5 text-[8px]"
                >
                  <div className="flex-1">
                    <span className={`font-bold ${order.action === ActionType.BUY || order.action === ActionType.COVER ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {order.action}
                    </span>
                    <span className="text-slate-400 ml-1">{order.type}</span>
                    <span className="text-white ml-1 font-mono">@${formatPrice(order.price)}</span>
                    <span className="text-slate-500 ml-1">({order.shares}sh)</span>
                  </div>
                  <button
                    onClick={() => actions.cancelOrder(order.id)}
                    className="p-0.5 rounded hover:bg-rose-900/30 text-rose-400 hover:text-rose-200 transition-colors"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Order Type Tooltip Portal */}
      {showOrderTooltip && createPortal(
        <div
          className="fixed w-96 bg-slate-800 border border-slate-700 rounded-lg shadow-2xl p-3 pointer-events-none"
          style={{
            top: `${orderTooltipPosition.top}px`,
            left: `${orderTooltipPosition.left}px`,
            zIndex: 99999
          }}
        >
          {/* Limit Orders Table */}
          <div className="mb-3">
            <h3 className="text-[10px] font-bold text-blue-400 mb-1.5 uppercase tracking-wide">Limit Orders</h3>
            <table className="w-full text-[9px] border-collapse">
              <thead>
                <tr className="border-b border-slate-700">
                  <th className="text-left py-1 px-2 text-slate-400 font-semibold">Order Type</th>
                  <th className="text-left py-1 px-2 text-slate-400 font-semibold">Trigger</th>
                  <th className="text-left py-1 px-2 text-slate-400 font-semibold">Description</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-slate-800 hover:bg-slate-700/30">
                  <td className="py-1 px-2 font-mono text-emerald-400">Limit BUY</td>
                  <td className="py-1 px-2 font-mono text-white">low ≤ limit</td>
                  <td className="py-1 px-2 text-slate-300">Open long position</td>
                </tr>
                <tr className="border-b border-slate-800 hover:bg-slate-700/30">
                  <td className="py-1 px-2 font-mono text-amber-400">Limit COVER</td>
                  <td className="py-1 px-2 font-mono text-white">low ≤ limit</td>
                  <td className="py-1 px-2 text-slate-300">Close short position</td>
                </tr>
                <tr className="border-b border-slate-800 hover:bg-slate-700/30">
                  <td className="py-1 px-2 font-mono text-rose-400">Limit SELL</td>
                  <td className="py-1 px-2 font-mono text-white">high ≥ limit</td>
                  <td className="py-1 px-2 text-slate-300">Close long position</td>
                </tr>
                <tr className="hover:bg-slate-700/30">
                  <td className="py-1 px-2 font-mono text-amber-400">Limit SHORT</td>
                  <td className="py-1 px-2 font-mono text-white">high ≥ limit</td>
                  <td className="py-1 px-2 text-slate-300">Open short position</td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Stop Orders Table */}
          <div>
            <h3 className="text-[10px] font-bold text-amber-400 mb-1.5 uppercase tracking-wide">Stop Orders</h3>
            <table className="w-full text-[9px] border-collapse">
              <thead>
                <tr className="border-b border-slate-700">
                  <th className="text-left py-1 px-2 text-slate-400 font-semibold">Order Type</th>
                  <th className="text-left py-1 px-2 text-slate-400 font-semibold">Trigger</th>
                  <th className="text-left py-1 px-2 text-slate-400 font-semibold">Description</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-slate-800 hover:bg-slate-700/30">
                  <td className="py-1 px-2 font-mono text-emerald-400">Stop BUY</td>
                  <td className="py-1 px-2 font-mono text-white">high ≥ stop</td>
                  <td className="py-1 px-2 text-slate-300">Breakout long entry</td>
                </tr>
                <tr className="border-b border-slate-800 hover:bg-slate-700/30">
                  <td className="py-1 px-2 font-mono text-amber-400">Stop COVER</td>
                  <td className="py-1 px-2 font-mono text-white">high ≥ stop</td>
                  <td className="py-1 px-2 text-slate-300">Short stop-loss</td>
                </tr>
                <tr className="border-b border-slate-800 hover:bg-slate-700/30">
                  <td className="py-1 px-2 font-mono text-rose-400">Stop SELL</td>
                  <td className="py-1 px-2 font-mono text-white">low ≤ stop</td>
                  <td className="py-1 px-2 text-slate-300">Long stop-loss</td>
                </tr>
                <tr className="hover:bg-slate-700/30">
                  <td className="py-1 px-2 font-mono text-amber-400">Stop SHORT</td>
                  <td className="py-1 px-2 font-mono text-white">low ≤ stop</td>
                  <td className="py-1 px-2 text-slate-300">Breakout short entry</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>,
        document.body
      )}

      {/* Fees & Margin Tooltip Portal */}
      {showFeesTooltip && createPortal(
        <div
          className="fixed w-80 bg-slate-800 border border-slate-700 rounded-lg shadow-2xl p-3 pointer-events-none"
          style={{
            top: `${feesTooltipPosition.top}px`,
            left: `${feesTooltipPosition.left}px`,
            zIndex: 99999
          }}
        >
          <h3 className="text-[10px] font-bold text-emerald-400 mb-2 uppercase tracking-wide">Trading Fees & Requirements</h3>

          {/* Commission */}
          <div className="mb-3 bg-slate-900/50 rounded p-2 border border-slate-700">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[9px] text-slate-400 font-semibold uppercase">Commission Rate</span>
              <span className="text-[11px] font-mono font-bold text-blue-400">{(CONSTANTS.COMMISSION_RATE * 100).toFixed(2)}%</span>
            </div>
            <p className="text-[8px] text-slate-400 leading-relaxed">
              Applied to all trades (BUY, SELL, SHORT, COVER). Calculated as a percentage of trade value.
            </p>
            <div className="mt-1.5 text-[8px] text-slate-500 font-mono">
              Example: $10,000 trade → ${(10000 * CONSTANTS.COMMISSION_RATE).toFixed(2)} commission
            </div>
          </div>

          {/* Short Margin */}
          <div className="bg-slate-900/50 rounded p-2 border border-amber-700/50">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[9px] text-amber-400 font-semibold uppercase">Short Margin Requirement</span>
              <span className="text-[11px] font-mono font-bold text-amber-400">150%</span>
            </div>
            <p className="text-[8px] text-slate-400 leading-relaxed mb-1">
              做空需要 150% 總保證金（100% 來自賣出收益 + 50% 額外現金保證金）。保證金在 COVER 時返還。
            </p>
            <div className="text-[8px] text-slate-500 font-mono space-y-0.5">
              <div>• 做空 $10,000 → 需要 $5,000 現金 + 手續費</div>
              <div>• $10,000 現金 → 最大做空 $19,960</div>
            </div>
            <div className="mt-1.5 pt-1.5 border-t border-slate-700 text-[8px] text-amber-300">
              💡 2倍槓桿：$100,000 現金可做空約 $200,000
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Strategy Panel Modal */}
      <StrategyPanel
        isOpen={showStrategyPanel}
        onClose={() => setShowStrategyPanel(false)}
      />

      {/* Leverage Warning Modal */}
      {pendingLeverageOrder && (
        <LeverageWarningModal
          isOpen={showLeverageWarning}
          onClose={() => {
            setShowLeverageWarning(false);
            setPendingLeverageOrder(null);
          }}
          onConfirm={handleConfirmLeverageOrder}
          tradeValue={pendingLeverageOrder.shares * pendingLeverageOrder.price}
          cash={cash}
          symbol={currentStock}
        />
      )}

      {/* Insufficient Funds Modal */}
      {pendingOrderData && (
        <InsufficientFundsModal
          isOpen={showInsufficientFunds}
          onClose={() => {
            setShowInsufficientFunds(false);
            setPendingOrderData(null);
          }}
          action={pendingOrderData.action}
          shares={pendingOrderData.shares}
          price={targetPrice}
          availableCash={cash}
        />
      )}

      {/* Short Adjustment Modal */}
      {pendingOrderData && pendingOrderData.adjustedShares && (
        <ShortAdjustmentModal
          isOpen={showShortAdjustment}
          onClose={() => {
            setShowShortAdjustment(false);
            setPendingOrderData(null);
          }}
          onConfirm={handleConfirmAdjustedShort}
          originalShares={pendingOrderData.shares}
          adjustedShares={pendingOrderData.adjustedShares}
          price={targetPrice}
          availableCash={cash}
        />
      )}

      {/* Short Optimization Modal */}
      {shortOptimizationData && (
        <ShortOptimizationModal
          isOpen={showShortOptimization}
          onClose={() => {
            setShowShortOptimization(false);
            setShortOptimizationData(null);
          }}
          onUseCurrentAmount={handleUseCurrentShortAmount}
          onUseMaxAmount={handleUseMaxShortAmount}
          currentAmount={shortOptimizationData.currentAmount}
          maxAmount={shortOptimizationData.maxAmount}
          currentShares={shortOptimizationData.currentShares}
          maxShares={shortOptimizationData.maxShares}
          price={targetPrice}
          cash={cash}
        />
      )}
    </div>
  );
};

// Helper Components
const DrawingToolButton = ({ icon, active, onClick, title }: any) => (
  <button
    onClick={onClick}
    className={`p-1 rounded transition-colors ${active ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white hover:bg-slate-700'}`}
    title={title}
  >
    {icon}
  </button>
);

const IndicatorToggle = ({ label, active, onClick, color }: any) => (
  <button
    onClick={onClick}
    className={`text-[9px] px-2 py-1 rounded font-mono border transition-all ${active ? `${color} text-white border-transparent shadow` : 'bg-slate-700 text-slate-400 border-transparent hover:border-slate-500'}`}
  >
    {label}
  </button>
);
