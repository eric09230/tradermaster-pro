import React from 'react';
import { useGameStore } from '../store/gameStore';
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  RotateCcw,
  X,
  Target,
  BarChart2,
  Settings,
  AlertOctagon,
  Eye,
  ArrowUpRight,
  ArrowDownRight
} from 'lucide-react';
import { TooltipMode } from '../types';

interface AccountPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AccountPanel: React.FC<AccountPanelProps> = ({ isOpen, onClose }) => {
  const {
    cash,
    initialCash,
    realizedPnL,
    trades,
    actions,
    userSettings,
    totalClosedTrades,
    totalWinningTrades,
    totalLosingTrades
  } = useGameStore();

  const handleResetCash = () => {
    if (confirm('⚠️ 確認重置帳戶？\n\n這將恢復初始資金並清除所有交易紀錄。')) {
      actions.reset();
      onClose();
    }
  };

  // --- 統計數據計算 ---
  const currentClosedTrades = trades.filter(t => t.pnl !== undefined);
  const currentWinningTrades = currentClosedTrades.filter(t => (t.pnl || 0) > 0).length;
  const currentLosingTrades = currentClosedTrades.filter(t => (t.pnl || 0) < 0).length;

  const lifetimeClosedTrades = totalClosedTrades + currentClosedTrades.length;
  const lifetimeWinningTrades = totalWinningTrades + currentWinningTrades;
  const lifetimeLosingTrades = totalLosingTrades + currentLosingTrades;
  const lifetimeWinRate = lifetimeClosedTrades > 0
    ? (lifetimeWinningTrades / lifetimeClosedTrades) * 100
    : 0;

  const totalPnLPercent = ((cash - initialCash) / initialCash) * 100;

  // 格式化工具
  const fmtMoney = (val: number) => val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmtInt = (val: number) => val.toLocaleString('en-US');

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      {/* 1. 背景遮罩 (Backdrop) */}
      <div
        className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm transition-opacity duration-300"
        onClick={onClose}
      />

      {/* 2. 主視窗 (Main Modal) */}
      <div className="relative w-full max-w-2xl bg-[#0f1115] border border-white/5 rounded-3xl shadow-2xl shadow-black overflow-hidden flex flex-col max-h-[90vh] animate-in fade-in zoom-in-95 duration-200">

        {/* 裝飾性光暈 */}
        <div className="absolute top-0 right-0 w-[300px] h-[300px] bg-blue-500/10 blur-[100px] rounded-full pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-[200px] h-[200px] bg-emerald-500/5 blur-[80px] rounded-full pointer-events-none" />

        {/* --- Header --- */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-white/5 z-10">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-gradient-to-br from-blue-600 to-indigo-600 rounded-xl shadow-lg shadow-blue-500/20">
              <Wallet className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white tracking-tight">Account Overview</h2>
              <div className="flex items-center gap-1.5 opacity-60">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-[10px] font-mono text-zinc-300 uppercase tracking-widest">LIVE TRADING</span>
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full hover:bg-white/5 transition-colors text-zinc-500 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* --- Body (Scrollable) --- */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar z-10">

          {/* Section 1: Hero Asset Card */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Total Assets */}
            <div className="bg-gradient-to-br from-white/5 to-white/[0.02] border border-white/10 rounded-2xl p-6 relative overflow-hidden group">
              <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/5 to-transparent -translate-x-full group-hover:translate-x-full transition-transform duration-1000" />
              <div className="flex justify-between items-start mb-4">
                <span className="text-xs text-zinc-400 font-bold uppercase tracking-wider">Total Equity</span>
                <span className={`text-xs font-mono font-bold px-2 py-0.5 rounded-full border ${totalPnLPercent >= 0 ? 'border-emerald-500/30 text-emerald-400 bg-emerald-500/10' : 'border-rose-500/30 text-rose-400 bg-rose-500/10'}`}>
                  {totalPnLPercent >= 0 ? '+' : ''}{totalPnLPercent.toFixed(2)}%
                </span>
              </div>
              <div className="text-4xl font-mono font-bold text-white tracking-tight">
                <span className="text-zinc-600 text-2xl mr-1">$</span>
                {fmtMoney(cash)}
              </div>
              <div className="mt-4 flex items-center gap-2 text-xs text-zinc-500 font-medium">
                <div className="h-1 flex-1 bg-zinc-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full ${realizedPnL >= 0 ? 'bg-emerald-500' : 'bg-rose-500'}`}
                    style={{ width: `${Math.min(Math.abs(totalPnLPercent) * 2, 100)}%` }}
                  />
                </div>
                <span>Initial: ${fmtInt(initialCash)}</span>
              </div>
            </div>

            {/* PnL Stats */}
            <div className="bg-zinc-900/50 border border-white/5 rounded-2xl p-6 flex flex-col justify-between">
              <div>
                <span className="text-xs text-zinc-400 font-bold uppercase tracking-wider flex items-center gap-2">
                  <BarChart2 className="w-3.5 h-3.5" /> Realized P&L
                </span>
                <div className={`mt-2 text-2xl font-mono font-bold flex items-center gap-2 ${realizedPnL >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {realizedPnL >= 0 ? <ArrowUpRight className="w-6 h-6" /> : <ArrowDownRight className="w-6 h-6" />}
                  ${fmtMoney(Math.abs(realizedPnL))}
                </div>
              </div>
              <div className="mt-4 pt-4 border-t border-white/5 flex justify-between items-center text-xs">
                <span className="text-zinc-500">Win Rate (Lifetime)</span>
                <span className="font-mono font-bold text-white">{lifetimeWinRate.toFixed(1)}%</span>
              </div>
            </div>
          </div>

          {/* Section 2: Detailed Stats (Bento Grid) */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">

            {/* Win Count */}
            <StatBox
              label="Wins"
              value={lifetimeWinningTrades}
              icon={<TrendingUp className="w-4 h-4 text-emerald-400" />}
              subLabel="Trades"
            />

            {/* Loss Count */}
            <StatBox
              label="Losses"
              value={lifetimeLosingTrades}
              icon={<TrendingDown className="w-4 h-4 text-rose-400" />}
              subLabel="Trades"
            />

            {/* Total Trades */}
            <StatBox
              label="Total Executions"
              value={lifetimeClosedTrades}
              icon={<Target className="w-4 h-4 text-blue-400" />}
              subLabel="Closed"
            />

            {/* Profit Factor (Simulated logic) */}
            <div className="bg-zinc-900/30 border border-white/5 rounded-xl p-4 flex flex-col justify-center items-center">
              <div className="relative w-16 h-16 flex items-center justify-center">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 36 36">
                  <path d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" fill="none" stroke="#27272a" strokeWidth="3" />
                  <path d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" fill="none" stroke={lifetimeWinRate >= 50 ? '#10b981' : '#f43f5e'} strokeWidth="3" strokeDasharray={`${lifetimeWinRate}, 100`} />
                </svg>
                <span className="absolute text-xs font-bold text-white">{lifetimeWinRate.toFixed(0)}%</span>
              </div>
              <span className="text-[10px] text-zinc-500 uppercase font-bold mt-1">Win Ratio</span>
            </div>
          </div>

          {/* Section 3: Settings */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold text-zinc-500 uppercase tracking-widest flex items-center gap-2">
              <Settings className="w-3.5 h-3.5" /> Preferences
            </h3>

            <div className="bg-zinc-900/30 border border-white/5 rounded-xl p-1 flex">
              {[
                { mode: TooltipMode.COMPACT, label: 'Compact', desc: 'Top-Right' },
                { mode: TooltipMode.TERMINAL, label: 'Terminal', desc: 'Top-Left' },
                { mode: TooltipMode.OFF, label: 'Hidden', desc: 'No Tooltip' },
              ].map((opt) => (
                <button
                  key={opt.mode}
                  onClick={() => actions.setTooltipMode(opt.mode)}
                  className={`flex-1 py-2 px-3 rounded-lg text-xs transition-all flex flex-col items-center gap-0.5 ${userSettings.tooltipMode === opt.mode
                    ? 'bg-zinc-800 text-white shadow-sm border border-zinc-700'
                    : 'text-zinc-500 hover:bg-white/5 hover:text-zinc-300'
                    }`}
                >
                  <span className="font-bold">{opt.label}</span>
                  <span className="text-[9px] opacity-60 scale-90">{opt.desc}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Section 4: Danger Zone */}
          <div className="pt-4 mt-2 border-t border-white/5">
            <button
              onClick={handleResetCash}
              className="w-full group relative overflow-hidden rounded-xl border border-rose-900/30 bg-rose-950/10 hover:bg-rose-950/20 hover:border-rose-500/50 p-4 transition-all duration-300"
            >
              <div className="flex items-center justify-between relative z-10">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-rose-500/10 text-rose-500 group-hover:scale-110 transition-transform">
                    <AlertOctagon className="w-5 h-5" />
                  </div>
                  <div className="text-left">
                    <div className="text-sm font-bold text-rose-200 group-hover:text-white transition-colors">Reset Account</div>
                    <div className="text-[10px] text-rose-400/60">Clear all data and start over</div>
                  </div>
                </div>
                <div className="p-2 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-400">
                  <RotateCcw className="w-4 h-4" />
                </div>
              </div>
            </button>
          </div>

        </div>

        {/* --- Footer --- */}
        <div className="px-6 py-4 bg-[#09090b] border-t border-white/5 flex justify-between items-center">
          <div className="text-[10px] text-zinc-600 font-mono flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-zinc-700"></span>
            ID: USER-8821
          </div>
          <div className="text-[10px] text-zinc-600 font-mono">
            TM-PRO v2.4
          </div>
        </div>

      </div>
    </div>
  );
};

// 小組件：統計方塊
const StatBox = ({ label, value, icon, subLabel }: any) => (
  <div className="bg-zinc-900/30 border border-white/5 rounded-xl p-4 hover:bg-zinc-800/50 transition-colors group">
    <div className="flex justify-between items-start mb-2">
      <span className="text-[10px] font-bold text-zinc-500 uppercase group-hover:text-zinc-400 transition-colors">{label}</span>
      {icon}
    </div>
    <div className="flex items-end gap-1">
      <span className="text-xl font-mono font-bold text-white">{value}</span>
      <span className="text-[9px] text-zinc-600 mb-1">{subLabel}</span>
    </div>
  </div>
);