import React from 'react';
import { useGameStore } from '../store/gameStore';
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  RotateCcw,
  X,
  Activity,
  Crosshair,
  BarChart3,
  AlertTriangle,
  ArrowRightLeft,
  Eye,
  Settings
} from 'lucide-react';
import { CONSTANTS, TooltipMode } from '../types';

interface AccountPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AccountPanel: React.FC<AccountPanelProps> = ({ isOpen, onClose }) => {
  const {
    cash,
    initialCash,
    realizedPnL,
    totalRealizedPnL,
    trades,
    actions,
    userSettings,
    totalClosedTrades,
    totalWinningTrades,
    totalLosingTrades
  } = useGameStore();

  const handleResetCash = () => {
    if (confirm('⚠️ 系統警告\n\n您即將重置交易帳戶。此操作將：\n• 恢復初始資金\n• 清空所有交易歷史\n• 強制平倉所有部位\n\n確定執行嗎？')) {
      actions.reset();
      onClose();
    }
  };

  // Current Session Statistics (for display purposes)
  const currentTotalTrades = trades.length;
  const currentClosedTrades = trades.filter(t => t.pnl !== undefined);
  const currentWinningTrades = currentClosedTrades.filter(t => (t.pnl || 0) > 0).length;
  const currentLosingTrades = currentClosedTrades.filter(t => (t.pnl || 0) < 0).length;

  // Lifetime Statistics (累計統計)
  const lifetimeClosedTrades = totalClosedTrades + currentClosedTrades.length;
  const lifetimeWinningTrades = totalWinningTrades + currentWinningTrades;
  const lifetimeLosingTrades = totalLosingTrades + currentLosingTrades;
  const lifetimeWinRate = lifetimeClosedTrades > 0
    ? (lifetimeWinningTrades / lifetimeClosedTrades) * 100
    : 0;
  
  // Formatters
  const formatCurrency = (val: number) => val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-black/60 backdrop-blur-lg transition-all duration-300"
        onClick={onClose}
      />

      {/* Main Container */}
      <div className="relative bg-[#09090b] border border-white/10 rounded-3xl w-full max-w-3xl shadow-2xl shadow-black overflow-hidden animate-in fade-in zoom-in-95 duration-200 flex flex-col max-h-[90vh]">
        
        {/* Background Ambient Glow */}
        <div className="absolute top-0 right-0 -translate-y-1/2 translate-x-1/2 w-96 h-96 bg-indigo-600/20 blur-[100px] rounded-full pointer-events-none" />
        <div className="absolute bottom-0 left-0 translate-y-1/2 -translate-x-1/2 w-64 h-64 bg-emerald-600/10 blur-[80px] rounded-full pointer-events-none" />

        {/* Header */}
        <div className="flex items-center justify-between px-8 py-6 border-b border-white/5 relative z-10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shadow-lg shadow-indigo-500/20">
              <Wallet className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white tracking-tight">資產總覽</h2>
              <div className="flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <p className="text-xs text-zinc-400 font-medium tracking-wide">SYSTEM ONLINE</p>
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="group p-2 rounded-full hover:bg-white/5 transition-colors border border-transparent hover:border-white/10"
          >
            <X className="w-5 h-5 text-zinc-500 group-hover:text-white transition-colors" />
          </button>
        </div>

        {/* Scrollable Content Area */}
        <div className="p-8 overflow-y-auto custom-scrollbar relative z-10 space-y-6">
          
          {/* Hero Section: Balance & PnL */}
          <div className="grid md:grid-cols-3 gap-4">
            {/* Total Balance Card */}
            <div className="md:col-span-2 relative overflow-hidden rounded-2xl bg-zinc-900/50 border border-white/10 p-6 group">
              <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
              <div className="relative z-10">
                <span className="text-zinc-400 text-xs font-semibold uppercase tracking-wider flex items-center gap-2 mb-2">
                  <Wallet className="w-3.5 h-3.5" />
                  可用權益 (Equity)
                </span>
                <div className="text-4xl sm:text-5xl font-mono font-bold text-white tracking-tighter mb-1">
                  <span className="text-zinc-500 mr-1">$</span>
                  {formatCurrency(cash)}
                </div>
                <div className="text-xs text-zinc-500 font-medium mt-2 flex items-center gap-1">
                   本輪初始: <span className="font-mono text-zinc-400">${initialCash.toLocaleString()}</span>
                </div>
              </div>
            </div>

            {/* PnL Card */}
            <div className="relative overflow-hidden rounded-2xl bg-zinc-900/50 border border-white/10 p-6 flex flex-col justify-center">
               <span className="text-zinc-400 text-xs font-semibold uppercase tracking-wider mb-3 flex items-center gap-2">
                  <BarChart3 className="w-3.5 h-3.5" />
                  本局已實現
               </span>
               <div className={`text-2xl font-mono font-bold flex items-center gap-2 ${realizedPnL >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {realizedPnL >= 0 ? <TrendingUp className="w-6 h-6" /> : <TrendingDown className="w-6 h-6" />}
                  <span>{realizedPnL >= 0 ? '+' : ''}{formatCurrency(realizedPnL)}</span>
               </div>
               {/* Total Realized P&L */}
               <div className="text-xs text-zinc-500 font-medium mt-3 flex items-center justify-between border-t border-zinc-800 pt-3">
                  <span>總累積盈虧:</span>
                  <span className={`font-mono font-bold ${totalRealizedPnL >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                     {totalRealizedPnL >= 0 ? '+' : ''}${formatCurrency(Math.abs(totalRealizedPnL))}
                  </span>
               </div>
               {/* Visual Bar */}
               <div className="w-full bg-zinc-800 h-1.5 rounded-full mt-4 overflow-hidden">
                 <div
                   className={`h-full rounded-full transition-all duration-500 ${realizedPnL >= 0 ? 'bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.4)]' : 'bg-rose-500 shadow-[0_0_10px_rgba(244,63,94,0.4)]'}`}
                   style={{ width: '100%' }}
                 />
               </div>
            </div>
          </div>

          {/* Statistics Grid (Bento Style) */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">

            {/* Win Rate */}
            <div className="col-span-2 md:col-span-1 bg-zinc-900/30 border border-white/5 rounded-2xl p-5 hover:bg-zinc-800/50 transition-colors">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-zinc-500 font-semibold uppercase">勝率 (Win Rate)</span>
                <Crosshair className="w-4 h-4 text-indigo-400" />
              </div>
              <div className="text-2xl font-mono font-bold text-white">
                {lifetimeWinRate.toFixed(1)}<span className="text-sm text-zinc-600 ml-1">%</span>
              </div>
              <div className="w-full bg-zinc-800 h-1 mt-3 rounded-full">
                <div
                  className="bg-indigo-500 h-full rounded-full transition-all duration-700"
                  style={{ width: `${lifetimeWinRate}%` }}
                />
              </div>
            </div>

            {/* Total Trades */}
            <div className="bg-zinc-900/30 border border-white/5 rounded-2xl p-5 hover:bg-zinc-800/50 transition-colors">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-zinc-500 font-semibold uppercase">總交易</span>
                <Activity className="w-4 h-4 text-zinc-400" />
              </div>
              <div className="text-2xl font-mono font-bold text-white">{lifetimeClosedTrades}</div>
              <span className="text-[10px] text-zinc-600 uppercase">Closed Trades</span>
            </div>

            {/* Win/Loss Split */}
            <div className="col-span-2 md:col-span-2 bg-zinc-900/30 border border-white/5 rounded-2xl p-5 flex items-center justify-between hover:bg-zinc-800/50 transition-colors">
               <div className="flex items-center gap-4">
                  <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                    <TrendingUp className="w-5 h-5 text-emerald-500" />
                  </div>
                  <div>
                    <div className="text-xs text-zinc-500 uppercase font-semibold">獲利次數</div>
                    <div className="text-xl font-mono font-bold text-emerald-400">{lifetimeWinningTrades}</div>
                  </div>
               </div>
               <div className="h-8 w-[1px] bg-white/10"></div>
               <div className="flex items-center gap-4 text-right">
                  <div>
                    <div className="text-xs text-zinc-500 uppercase font-semibold">虧損次數</div>
                    <div className="text-xl font-mono font-bold text-rose-400">{lifetimeLosingTrades}</div>
                  </div>
                  <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20">
                    <TrendingDown className="w-5 h-5 text-rose-500" />
                  </div>
               </div>
            </div>
          </div>

          {/* Settings Section */}
          <div className="mt-8 pt-6 border-t border-white/5">
            <h3 className="text-xs font-bold text-zinc-500 uppercase tracking-widest mb-4 flex items-center gap-2">
              <Settings className="w-3.5 h-3.5" />
              顯示設定
            </h3>

            {/* OHLC Tooltip Mode Setting */}
            <div className="bg-zinc-900/30 border border-white/5 rounded-xl p-5 mb-4">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-indigo-500/10 rounded-lg">
                    <Eye className="w-4 h-4 text-indigo-400" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-white">K線資訊顯示模式</div>
                    <div className="text-xs text-zinc-500 mt-0.5">選擇滑鼠移動時顯示 OHLC 數據的方式</div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 mt-4">
                <button
                  onClick={() => actions.setTooltipMode(TooltipMode.COMPACT)}
                  className={`px-3 py-2.5 rounded-lg text-xs font-semibold transition-all ${
                    userSettings.tooltipMode === TooltipMode.COMPACT
                      ? 'bg-indigo-600 text-white border-2 border-indigo-400'
                      : 'bg-zinc-800 text-zinc-400 border-2 border-transparent hover:border-zinc-600'
                  }`}
                >
                  <div className="text-center">
                    <div className="font-bold mb-1">簡潔型</div>
                    <div className="text-[10px] opacity-70">右上角單行</div>
                  </div>
                </button>

                <button
                  onClick={() => actions.setTooltipMode(TooltipMode.TERMINAL)}
                  className={`px-3 py-2.5 rounded-lg text-xs font-semibold transition-all ${
                    userSettings.tooltipMode === TooltipMode.TERMINAL
                      ? 'bg-indigo-600 text-white border-2 border-indigo-400'
                      : 'bg-zinc-800 text-zinc-400 border-2 border-transparent hover:border-zinc-600'
                  }`}
                >
                  <div className="text-center">
                    <div className="font-bold mb-1">終端型</div>
                    <div className="text-[10px] opacity-70">左上角標籤</div>
                  </div>
                </button>

                <button
                  onClick={() => actions.setTooltipMode(TooltipMode.OFF)}
                  className={`px-3 py-2.5 rounded-lg text-xs font-semibold transition-all ${
                    userSettings.tooltipMode === TooltipMode.OFF
                      ? 'bg-indigo-600 text-white border-2 border-indigo-400'
                      : 'bg-zinc-800 text-zinc-400 border-2 border-transparent hover:border-zinc-600'
                  }`}
                >
                  <div className="text-center">
                    <div className="font-bold mb-1">關閉</div>
                    <div className="text-[10px] opacity-70">不顯示</div>
                  </div>
                </button>
              </div>
            </div>
          </div>

          {/* Danger Zone / Account Management */}
          <div className="mt-4 pt-6 border-t border-white/5">
            <h3 className="text-xs font-bold text-zinc-500 uppercase tracking-widest mb-4">帳戶管理</h3>
            <div className="group relative overflow-hidden bg-rose-950/10 border border-rose-900/30 hover:border-rose-500/50 rounded-xl p-1 transition-all duration-300">
              <div className="flex flex-col md:flex-row items-center justify-between p-4 gap-4">
                <div className="flex items-center gap-4">
                  <div className="p-3 bg-rose-500/10 rounded-lg group-hover:bg-rose-500/20 transition-colors">
                    <AlertTriangle className="w-5 h-5 text-rose-500" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-rose-100">重置模擬帳戶</div>
                    <div className="text-xs text-rose-400/60 mt-0.5">此操作不可逆，將清空所有數據</div>
                  </div>
                </div>
                <button
                  onClick={handleResetCash}
                  className="w-full md:w-auto flex items-center justify-center gap-2 px-6 py-2.5 bg-rose-600/10 hover:bg-rose-600 text-rose-500 hover:text-white text-sm font-semibold rounded-lg border border-rose-600/20 hover:border-rose-500 transition-all active:scale-95"
                >
                  <RotateCcw className="w-4 h-4" />
                  確認重置
                </button>
              </div>
            </div>
          </div>

        </div>

        {/* Footer */}
        <div className="p-4 bg-zinc-950 border-t border-white/5 flex justify-between items-center text-[10px] text-zinc-600 font-mono uppercase">
           <div className="flex items-center gap-4">
              <span className="flex items-center gap-1"><ArrowRightLeft className="w-3 h-3" /> Real-time PnL</span>
              <span className="hidden sm:inline text-zinc-700">|</span>
              <span className="hidden sm:inline">ID: 8821-X</span>
           </div>
           <div>TradeMaster Terminal v2.0</div>
        </div>

      </div>
    </div>
  );
};