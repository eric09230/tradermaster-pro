import React, { useState } from 'react';
import { useGameStore } from '../store/gameStore';
import { DrawingType, ActionType } from '../types';
import { X, TrendingUp, Zap, Percent, Ruler, Magnet, ChevronDown, ChevronUp } from 'lucide-react';

export const ToolsPanel: React.FC = () => {
  const {
    isDrawingMode, currentDrawingType, drawingTempPoint, drawings, userSettings,
    showSMA20, showSMA50, showEMA20, showBollinger, pendingOrders,
    actions
  } = useGameStore();

  const [drawingToolsExpanded, setDrawingToolsExpanded] = useState(false);
  const [indicatorsExpanded, setIndicatorsExpanded] = useState(false);
  const [ordersExpanded, setOrdersExpanded] = useState(false);

  return (
    <div className="w-56 border-l border-slate-800 bg-slate-900/50 flex flex-col shrink-0 overflow-y-auto">

      {/* Drawing Tools Section */}
      <div className="border-b border-slate-800">
        <button
          onClick={() => setDrawingToolsExpanded(!drawingToolsExpanded)}
          className="w-full px-3 py-2 flex items-center justify-between hover:bg-slate-800/50 transition-colors"
        >
          <span className="text-[10px] text-slate-400 font-bold uppercase">Drawing Tools</span>
          {drawingToolsExpanded ? (
            <ChevronUp className="w-3.5 h-3.5 text-slate-500" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
          )}
        </button>

        {drawingToolsExpanded && (
          <div className="px-3 pb-3 space-y-2">
            <div className="grid grid-cols-3 gap-1">
              <DrawingToolButton
                icon={<div className="w-4 h-1 bg-current" />}
                active={isDrawingMode && currentDrawingType === DrawingType.HORIZONTAL_LINE}
                onClick={() => actions.setDrawingType(DrawingType.HORIZONTAL_LINE)}
                title="Horizontal Line (水平線)"
              />
              <DrawingToolButton
                icon={<TrendingUp className="w-4 h-4" />}
                active={isDrawingMode && currentDrawingType === DrawingType.TREND_LINE}
                onClick={() => actions.setDrawingType(DrawingType.TREND_LINE)}
                title="Trend Line (線段)"
              />
              <DrawingToolButton
                icon={<Zap className="w-4 h-4" />}
                active={isDrawingMode && currentDrawingType === DrawingType.RAY}
                onClick={() => actions.setDrawingType(DrawingType.RAY)}
                title="Ray (射線)"
              />
              <DrawingToolButton
                icon={<Percent className="w-4 h-4" />}
                active={isDrawingMode && currentDrawingType === DrawingType.FIBONACCI}
                onClick={() => actions.setDrawingType(DrawingType.FIBONACCI)}
                title="Fibonacci (黃金分割)"
              />
              <DrawingToolButton
                icon={<Ruler className="w-4 h-4" />}
                active={isDrawingMode && currentDrawingType === DrawingType.PRICE_RANGE}
                onClick={() => actions.setDrawingType(DrawingType.PRICE_RANGE)}
                title="Price Range (空間計算)"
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
                  className="p-1.5 rounded text-rose-400 hover:text-rose-200 hover:bg-rose-900/30 transition-colors"
                  title={isDrawingMode ? "Cancel Drawing" : "Clear All Drawings"}
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Magnet Toggle */}
            <button
              onClick={actions.toggleMagnet}
              className={`w-full p-1.5 rounded transition-all flex items-center justify-center gap-1.5 text-[10px] font-bold ${
                userSettings.magnetEnabled
                  ? 'bg-blue-600 text-white hover:bg-blue-700'
                  : 'bg-slate-700 text-slate-400 hover:bg-slate-600'
              }`}
              title={`Magnet: ${userSettings.magnetEnabled ? 'ON' : 'OFF'} (Hold Shift to temporarily ${userSettings.magnetEnabled ? 'disable' : 'enable'})`}
            >
              <Magnet className="w-3.5 h-3.5" />
              <span>MAGNET {userSettings.magnetEnabled ? 'ON' : 'OFF'}</span>
            </button>

            {drawingTempPoint && (
              <div className="text-[9px] text-amber-400 font-mono bg-amber-950/30 px-2 py-1 rounded text-center">
                Click second point
              </div>
            )}
          </div>
        )}
      </div>

      {/* Indicators Section */}
      <div className="border-b border-slate-800">
        <button
          onClick={() => setIndicatorsExpanded(!indicatorsExpanded)}
          className="w-full px-3 py-2 flex items-center justify-between hover:bg-slate-800/50 transition-colors"
        >
          <span className="text-[10px] text-slate-400 font-bold uppercase">Indicators</span>
          {indicatorsExpanded ? (
            <ChevronUp className="w-3.5 h-3.5 text-slate-500" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
          )}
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

      {/* Pending Orders Section (only show if there are orders) */}
      {pendingOrders.length > 0 && (
        <div className="border-b border-slate-800">
          <button
            onClick={() => setOrdersExpanded(!ordersExpanded)}
            className="w-full px-3 py-2 flex items-center justify-between hover:bg-slate-800/50 transition-colors"
          >
            <span className="text-[10px] text-slate-400 font-bold uppercase">
              Pending Orders ({pendingOrders.length})
            </span>
            {ordersExpanded ? (
              <ChevronUp className="w-3.5 h-3.5 text-slate-500" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
            )}
          </button>

          {ordersExpanded && (
            <div className="px-3 pb-3 space-y-1 max-h-32 overflow-y-auto">
              {pendingOrders.map(order => (
                <div
                  key={order.id}
                  className="flex items-center justify-between bg-slate-900/50 rounded p-1.5 text-[9px]"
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
                    title="Cancel Order"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

const DrawingToolButton = ({ icon, active, onClick, title }: any) => (
  <button
    onClick={onClick}
    className={`p-1.5 rounded transition-colors ${active ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white hover:bg-slate-700'}`}
    title={title}
  >
    {icon}
  </button>
);

const IndicatorToggle = ({ label, active, onClick, color }: any) => (
  <button
    onClick={onClick}
    className={`text-[10px] px-2 py-1 rounded font-mono border transition-all ${active ? `${color} text-white border-transparent shadow` : 'bg-slate-700 text-slate-400 border-transparent hover:border-slate-500'}`}
  >
    {label}
  </button>
);
