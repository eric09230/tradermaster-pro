
import React, { useEffect, useState, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useGameStore } from '../store/gameStore';
import { Play, Pause, SkipForward, AlertCircle, Clock, XCircle, HelpCircle } from 'lucide-react';
import { OrderType, ActionType, CONSTANTS } from '../types';
import { ToolsPanel } from './ToolsPanel';

export const ControlPanel: React.FC = () => {
  const { actions, isPlaying, shares, isGameOver, cash, fullData, currentIndex, avgEntryPrice, realizedPnL } = useGameStore();
  const currentPrice = fullData[currentIndex]?.close || 0;
  // Force HMR update

  // Local State
  const [orderType, setOrderType] = useState<OrderType>(OrderType.MARKET);
  const [inputPrice, setInputPrice] = useState<string>('');

  // Separate sliders for buying and selling
  const [buySliderPercent, setBuySliderPercent] = useState<number>(0);
  const [sellSliderPercent, setSellSliderPercent] = useState<number>(0);

  // Buy/Sell amounts
  const [buyAmount, setBuyAmount] = useState<string>('');
  const [sellShares, setSellShares] = useState<string>('');

  const [playbackSpeed, setPlaybackSpeed] = useState<number>(500); // ms
  const [showOrderTooltip, setShowOrderTooltip] = useState<boolean>(false);
  const [showFeesTooltip, setShowFeesTooltip] = useState<boolean>(false);
  const orderHelpIconRef = useRef<HTMLDivElement>(null);
  const feesHelpIconRef = useRef<HTMLDivElement>(null);
  const [orderTooltipPosition, setOrderTooltipPosition] = useState({ top: 0, left: 0 });
  const [feesTooltipPosition, setFeesTooltipPosition] = useState({ top: 0, left: 0 });

  // Reset inputs when switching stocks
  useEffect(() => {
    setInputPrice('');
    setBuyAmount('');
    setSellShares('');
    setBuySliderPercent(0);
    setSellSliderPercent(0);
  }, [fullData]);

  // Auto-play interval with dynamic speed
  useEffect(() => {
    let interval: any;
    if (isPlaying && !isGameOver) {
      interval = setInterval(() => {
        actions.nextCandle();
      }, playbackSpeed);
    }
    return () => clearInterval(interval);
  }, [isPlaying, isGameOver, actions, playbackSpeed]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isGameOver) return;
      if (e.code === 'Space') actions.togglePlay();
      if (e.code === 'ArrowRight') actions.nextCandle();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [actions, isGameOver]);

  // --- Buy Slider Logic ---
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

  // --- Sell Slider Logic ---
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

  // Buy calculations
  const buyAmountValue = parseFloat(buyAmount) || 0;
  const buyShares = targetPrice > 0 ? Math.floor(buyAmountValue / targetPrice) : 0;
  const buyEstimatedCost = buyShares * targetPrice;
  const canAffordBuy = cash >= buyEstimatedCost * (1 + CONSTANTS.COMMISSION_RATE);

  // Sell calculations
  const sellSharesValue = parseInt(sellShares) || 0;
  const sellEstimatedProceeds = sellSharesValue * targetPrice;

  const hasLong = shares > 0.0001;
  const hasShort = shares < -0.0001;
  const hasPosition = Math.abs(shares) > 0.0001;

  // Calculate unrealized P&L
  const unrealizedPnL = hasPosition ? (currentPrice - avgEntryPrice) * shares : 0;
  const unrealizedPnLPercent = avgEntryPrice > 0 ? (unrealizedPnL / (avgEntryPrice * Math.abs(shares))) * 100 : 0;

  // Update Order Type tooltip position with smart positioning
  useEffect(() => {
    if (showOrderTooltip && orderHelpIconRef.current) {
      const rect = orderHelpIconRef.current.getBoundingClientRect();
      const tooltipHeight = 320; // Approximate height of tooltip
      const tooltipWidth = 384; // w-96 = 384px

      // Check if tooltip fits above the icon
      const fitsAbove = rect.top > tooltipHeight + 20;

      // Check if tooltip fits on the right
      const fitsRight = window.innerWidth - rect.right > tooltipWidth + 20;

      if (fitsAbove) {
        // Show above
        setOrderTooltipPosition({
          top: rect.top - tooltipHeight - 10,
          left: rect.left
        });
      } else if (fitsRight) {
        // Show on the right
        setOrderTooltipPosition({
          top: Math.max(10, rect.top - tooltipHeight / 2),
          left: rect.right + 10
        });
      } else {
        // Show below (fallback)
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
      const fitsRight = window.innerWidth - rect.right > tooltipWidth + 20;

      if (fitsAbove) {
        setFeesTooltipPosition({
          top: rect.top - tooltipHeight - 10,
          left: rect.left
        });
      } else if (fitsRight) {
        setFeesTooltipPosition({
          top: Math.max(10, rect.top - tooltipHeight / 2),
          left: rect.right + 10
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
    <div className="h-55 border-t border-slate-800 bg-slate-900 flex shrink-0 shadow-2xl z-40 select-none">

      {/* 1. Playback Controls (Left) */}
      <div className="w-40 border-r border-slate-800 p-2 flex flex-col justify-center items-center space-y-2 bg-slate-900/50">
        <div className="flex space-x-2 w-full justify-center">
          <button
            onClick={actions.togglePlay}
            className={`flex items-center justify-center w-10 h-10 rounded-full transition-all ${isPlaying ? 'bg-amber-500/10 text-amber-500 hover:bg-amber-500/20' : 'bg-slate-700 text-slate-300 hover:bg-slate-600'}`}
          >
            {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
          </button>
          <button
            onClick={actions.nextCandle}
            disabled={isPlaying}
            className="flex items-center justify-center w-10 h-10 rounded-full bg-slate-700 text-slate-300 hover:bg-slate-600 transition-colors disabled:opacity-30"
          >
            <SkipForward className="w-4 h-4" />
          </button>
        </div>

        {/* Speed Slider */}
        <div className="w-full px-1 flex items-center space-x-1">
          <Clock className="w-3 h-3 text-slate-500" />
          <input
            type="range"
            min="100"
            max="2000"
            step="100"
            value={2100 - playbackSpeed}
            onChange={(e) => setPlaybackSpeed(2100 - parseInt(e.target.value))}
            className="w-full h-1 bg-slate-700 rounded-lg appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-2.5 [&::-webkit-slider-thumb]:h-2.5 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-blue-500"
          />
        </div>
      </div>

      {/* 2. Order Ticket (Center/Right) */}
      <div className="flex-1 p-2 flex items-stretch space-x-2 overflow-hidden relative">

        {/* Order Type & Price */}
        <div className="flex flex-col space-y-2 w-36 shrink-0">
          {/* Order Type Buttons */}
          <div className="space-y-1">
            <div className="flex items-center gap-1 ml-1">
              <label className="text-[8px] uppercase text-slate-500 font-bold">Order Type</label>

              {/* Help Icon with Tooltip */}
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
          </div>

          {/* Price Input */}
          <div className="relative flex-1">
            <label className="text-[8px] uppercase text-slate-500 font-bold ml-1">Price</label>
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

        {/* SELL Section (when has position) */}
        {hasPosition && (
          <div className="flex flex-col space-y-1.5 border-r border-slate-800 pr-2 w-44 shrink-0">
            <div className="text-[9px] uppercase text-rose-400 font-bold">
              {hasLong ? 'SELL' : 'COVER'}
            </div>

            {/* Position Info */}
            <div className="bg-slate-800/50 rounded p-1.5 space-y-0.5">
              <div className="flex justify-between text-[8px]">
                <span className="text-slate-400">Pos:</span>
                <span className="text-white font-mono">{Math.abs(shares).toFixed(0)} sh</span>
              </div>
              <div className="flex justify-between text-[8px]">
                <span className="text-slate-400">Avg:</span>
                <span className="text-white font-mono">${avgEntryPrice.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-[8px]">
                <span className="text-slate-400">P&L:</span>
                <span className={`font-mono font-bold ${unrealizedPnL >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                  ${unrealizedPnL.toFixed(0)} ({unrealizedPnLPercent >= 0 ? '+' : ''}{unrealizedPnLPercent.toFixed(1)}%)
                </span>
              </div>
            </div>

            {/* Position Slider */}
            <div className="w-full space-y-1">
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
                className="w-full bg-slate-800 border border-slate-700 rounded p-1.5 text-[10px] font-mono text-white focus:outline-none focus:border-rose-500"
                placeholder="0"
              />
              <div className="absolute right-1.5 top-1.5 text-[8px] text-slate-500">sh</div>
            </div>

            {/* Sell Button */}
            <button
              onClick={() => handleSellOrder(hasLong ? ActionType.SELL : ActionType.COVER)}
              disabled={!sellSharesValue || sellSharesValue > Math.abs(shares)}
              className="w-full py-2 rounded text-white font-bold text-[10px] tracking-wide shadow-lg disabled:opacity-50 disabled:bg-slate-800 bg-rose-600 hover:bg-rose-500 transition-all"
            >
              {hasLong ? 'SELL' : 'COVER'}
            </button>
          </div>
        )}

        {/* BUY Section */}
        <div className="flex flex-col space-y-1.5 w-44 shrink-0">
          <div className="flex items-center gap-1">
            <div className="text-[9px] uppercase text-emerald-400 font-bold">
              {hasShort ? 'ADD SHORT' : hasLong ? 'ADD LONG' : 'BUY / SHORT'}
            </div>

            {/* Fees Help Icon */}
            <div
              ref={feesHelpIconRef}
              onMouseEnter={() => setShowFeesTooltip(true)}
              onMouseLeave={() => setShowFeesTooltip(false)}
            >
              <HelpCircle className="w-3 h-3 text-slate-500 hover:text-emerald-400 cursor-help transition-colors" />
            </div>
          </div>

          {/* Buying Power Info */}
          <div className="bg-slate-800/50 rounded p-1.5 space-y-0.5">
            <div className="flex justify-between text-[8px]">
              <span className="text-slate-400">Cash:</span>
              <span className="text-white font-mono">${cash.toFixed(0)}</span>
            </div>
            <div className="flex justify-between text-[8px]">
              <span className="text-slate-400">B.Power:</span>
              <span className="text-white font-mono">${(cash / (1 + CONSTANTS.COMMISSION_RATE)).toFixed(0)}</span>
            </div>
          </div>

          {/* Buying Power Slider */}
          <div className="w-full space-y-1">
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
            <span className="absolute left-1.5 top-1.5 text-slate-400 text-[10px]">$</span>
            <input
              type="number"
              value={buyAmount}
              onChange={(e) => handleBuyAmountChange(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded p-1.5 pl-4 text-[10px] font-mono text-white focus:outline-none focus:border-emerald-500"
              placeholder="0"
            />
            <div className="absolute right-1.5 top-1.5 text-[8px] text-slate-500">~{buyShares}sh</div>
          </div>

          {/* Buy / Short Buttons */}
          <div className="flex space-x-1">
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

      </div>

      {/* 3. Tools Panel (Right) */}
      <ToolsPanel />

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
                  <td className="py-1 px-2 text-slate-300">Short stop-loss (buy to close)</td>
                </tr>
                <tr className="border-b border-slate-800 hover:bg-slate-700/30">
                  <td className="py-1 px-2 font-mono text-rose-400">Stop SELL</td>
                  <td className="py-1 px-2 font-mono text-white">low ≤ stop</td>
                  <td className="py-1 px-2 text-slate-300">Long stop-loss (sell to close)</td>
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
