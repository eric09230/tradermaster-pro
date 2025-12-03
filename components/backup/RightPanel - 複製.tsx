
import React, { useEffect, useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useGameStore } from '../store/gameStore';
import { HelpCircle, X, TrendingUp, Zap, Percent, Ruler, Magnet, ChevronDown, ChevronUp } from 'lucide-react';
import { OrderType, ActionType, CONSTANTS, DrawingType } from '../types';

export const RightPanel: React.FC = () => {
  console.log('🎛️ RightPanel: Component is rendering');

  const {
    actions, shares, cash, fullData, currentIndex,
    avgEntryPrice, pendingOrders,
    isDrawingMode, currentDrawingType, drawingTempPoint, drawings, userSettings,
    showSMA20, showSMA50, showEMA20, showBollinger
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

  // Reset inputs when switching stocks
  useEffect(() => {
    setInputPrice('');
    setBuyAmount('');
    setSellShares('');
    setBuySliderPercent(0);
    setSellSliderPercent(0);
  }, [fullData]);

  // Buy Slider Logic
  const handleBuySliderChange = (val: number) => {
    setBuySliderPercent(val);
    const maxBuyingPower = cash / (1 + CONSTANTS.COMMISSION_RATE);
    const amountToSpend = maxBuyingPower * (val / 100);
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
  const canAffordBuy = cash >= buyEstimatedCost * (1 + CONSTANTS.COMMISSION_RATE);
  const sellSharesValue = parseInt(sellShares) || 0;

  const hasLong = shares > 0.0001;
  const hasShort = shares < -0.0001;
  const hasPosition = Math.abs(shares) > 0.0001;

  const unrealizedPnL = hasPosition ? (currentPrice - avgEntryPrice) * shares : 0;
  const unrealizedPnLPercent = avgEntryPrice > 0 ? (unrealizedPnL / (avgEntryPrice * Math.abs(shares))) * 100 : 0;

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
    actions.placeOrder(action, orderType, buyShares, targetPrice);
    setBuyAmount('');
    setBuySliderPercent(0);
  };

  const handleSellOrder = (action: ActionType) => {
    if (sellSharesValue <= 0) return;
    actions.placeOrder(action, orderType, sellSharesValue, targetPrice);
    setSellShares('');
    setSellSliderPercent(0);
  };

  return (
    <div className="w-[25%] min-w-[300px] max-w-[500px] bg-slate-900 flex flex-col flex-shrink-0 overflow-y-auto border-l border-slate-800">

      {/* 1. Order Type Section */}
      <div className="border-b border-slate-800 p-3 space-y-2">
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

        <div className="flex gap-1">
          {[OrderType.MARKET, OrderType.LIMIT, OrderType.STOP].map(t => (
            <button
              key={t}
              onClick={() => setOrderType(t)}
              className={`flex-1 py-1.5 text-[10px] font-bold rounded transition-all ${
                orderType === t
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
              value={orderType === OrderType.MARKET ? currentPrice.toFixed(2) : inputPrice}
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
            <span className="text-slate-400">Cash:</span>
            <span className="text-white font-mono">${cash.toFixed(0)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">B.Power:</span>
            <span className="text-white font-mono">${(cash / (1 + CONSTANTS.COMMISSION_RATE)).toFixed(0)}</span>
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
            disabled={!buyShares || !canAffordBuy}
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
              <span className="text-white font-mono">${avgEntryPrice.toFixed(2)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">P&L:</span>
              <span className={`font-mono font-bold ${unrealizedPnL >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                ${unrealizedPnL.toFixed(0)} ({unrealizedPnLPercent >= 0 ? '+' : ''}{unrealizedPnLPercent.toFixed(1)}%)
              </span>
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
              className={`w-full p-1.5 rounded transition-all flex items-center justify-center gap-1.5 text-[9px] font-bold ${
                userSettings.magnetEnabled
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
              <IndicatorToggle label="SMA 20" active={showSMA20} onClick={actions.toggleSMA20} color="bg-amber-500" />
              <IndicatorToggle label="SMA 50" active={showSMA50} onClick={actions.toggleSMA50} color="bg-blue-600" />
              <IndicatorToggle label="EMA 20" active={showEMA20} onClick={actions.toggleEMA20} color="bg-purple-500" />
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
                    <span className="text-white ml-1 font-mono">@${order.price.toFixed(2)}</span>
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
              Short selling requires 150% of the position value as collateral (margin). This amount is locked until you cover the position.
            </p>
            <div className="text-[8px] text-slate-500 font-mono space-y-0.5">
              <div>• Short $10,000 → Need $15,000 cash</div>
              <div>• Max short with $10,000 → $6,666</div>
            </div>
            <div className="mt-1.5 pt-1.5 border-t border-slate-700 text-[8px] text-amber-300">
              💡 Margin is returned when you COVER the position (plus/minus P&L)
            </div>
          </div>
        </div>,
        document.body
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
