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
  ArrowUpRight,
  ArrowDownRight,
  Activity,
  DollarSign,
  Percent,
  Award,
  TrendingDownIcon,
  Globe
} from 'lucide-react';
import { TooltipMode, MarketType } from '../types';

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
    if (confirm('⚠️ Reset Account?\n\nThis will restore initial cash and clear all trading history.')) {
      actions.reset();
      onClose();
    }
  };

  // --- Statistics Calculation ---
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
  const profitFactor = lifetimeLosingTrades > 0
    ? lifetimeWinningTrades / lifetimeLosingTrades
    : lifetimeWinningTrades > 0 ? 999 : 0;

  // Formatting utilities
  const fmtMoney = (val: number) => val.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmtInt = (val: number) => val.toLocaleString('en-US');

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-slate-950/80 backdrop-blur-md transition-opacity duration-300"
        onClick={onClose}
      />

      {/* Main Modal */}
      <div className="relative w-full max-w-4xl bg-slate-900 border border-slate-700/50 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] animate-in fade-in zoom-in-95 duration-200">

        {/* Decorative Gradient Overlays */}
        <div className="absolute top-0 right-0 w-[400px] h-[400px] bg-gradient-to-br from-blue-600/10 via-purple-600/5 to-transparent blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-[300px] h-[300px] bg-gradient-to-tr from-emerald-600/10 to-transparent blur-3xl pointer-events-none" />

        {/* Header */}
        <div className="relative flex items-center justify-between px-8 py-6 border-b border-slate-700/50 bg-gradient-to-r from-slate-800/50 to-slate-900/50 backdrop-blur-sm">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl shadow-lg shadow-blue-500/30">
              <Wallet className="w-6 h-6 text-white" />
            </div>
            <div>
              <h2 className="text-2xl font-bold text-white tracking-tight">Account Dashboard</h2>
              <div className="flex items-center gap-2 mt-1">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-xs font-mono text-slate-400 uppercase tracking-wider">Live Trading Session</span>
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2.5 rounded-xl hover:bg-slate-800 transition-all text-slate-400 hover:text-white border border-transparent hover:border-slate-700"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body (Scrollable) */}
        <div className="relative flex-1 overflow-y-auto p-8 space-y-8 custom-scrollbar">

          {/* Section 1: Portfolio Overview */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Total Equity Card */}
            <div className="lg:col-span-2 bg-gradient-to-br from-slate-800/80 to-slate-800/40 border border-slate-700/50 rounded-xl p-6 relative overflow-hidden group">
              <div className="absolute inset-0 bg-gradient-to-r from-blue-600/5 via-purple-600/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />
              <div className="relative">
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center gap-2">
                    <DollarSign className="w-4 h-4 text-slate-500" />
                    <span className="text-sm text-slate-400 font-bold uppercase tracking-wider">Total Equity</span>
                  </div>
                  <span className={`text-sm font-mono font-bold px-3 py-1.5 rounded-lg border ${totalPnLPercent >= 0 ? 'border-emerald-500/40 text-emerald-400 bg-emerald-500/10' : 'border-rose-500/40 text-rose-400 bg-rose-500/10'}`}>
                    {totalPnLPercent >= 0 ? '+' : ''}{totalPnLPercent.toFixed(2)}%
                  </span>
                </div>
                <div className="flex items-baseline gap-3 mb-6">
                  <span className="text-5xl font-mono font-bold text-white tracking-tight">${fmtMoney(cash)}</span>
                  <span className="text-lg text-slate-500 font-medium">USD</span>
                </div>
                <div className="flex items-center gap-4 text-sm">
                  <div className="flex-1">
                    <div className="h-2 bg-slate-700/50 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all duration-500 ${totalPnLPercent >= 0 ? 'bg-gradient-to-r from-emerald-500 to-emerald-400' : 'bg-gradient-to-r from-rose-500 to-rose-400'}`}
                        style={{ width: `${Math.min(Math.abs(totalPnLPercent) * 2, 100)}%` }}
                      />
                    </div>
                  </div>
                  <span className="text-slate-500 font-mono font-medium">Starting: ${fmtInt(initialCash)}</span>
                </div>
              </div>
            </div>

            {/* Realized P&L Card */}
            <div className="bg-gradient-to-br from-slate-800/80 to-slate-800/40 border border-slate-700/50 rounded-xl p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-2 mb-4">
                  <BarChart2 className="w-4 h-4 text-slate-500" />
                  <span className="text-sm text-slate-400 font-bold uppercase tracking-wider">Realized P&L</span>
                </div>
                <div className={`flex items-center gap-3 ${realizedPnL >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {realizedPnL >= 0 ? <ArrowUpRight className="w-7 h-7" /> : <ArrowDownRight className="w-7 h-7" />}
                  <span className="text-3xl font-mono font-bold">${fmtMoney(Math.abs(realizedPnL))}</span>
                </div>
              </div>
              <div className="mt-6 pt-4 border-t border-slate-700/50 flex justify-between items-center">
                <span className="text-xs text-slate-500 font-medium">Closed Trades</span>
                <span className="text-lg font-mono font-bold text-white">{lifetimeClosedTrades}</span>
              </div>
            </div>
          </div>

          {/* Section 2: Performance Metrics Grid */}
          <div>
            <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-4 flex items-center gap-2">
              <Activity className="w-4 h-4" /> Performance Metrics
            </h3>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <MetricCard
                label="Win Rate"
                value={`${lifetimeWinRate.toFixed(1)}%`}
                icon={<Percent className="w-5 h-5 text-emerald-400" />}
                trend={lifetimeWinRate >= 50 ? 'positive' : 'negative'}
              />
              <MetricCard
                label="Winning Trades"
                value={lifetimeWinningTrades}
                icon={<TrendingUp className="w-5 h-5 text-emerald-400" />}
                trend="neutral"
              />
              <MetricCard
                label="Losing Trades"
                value={lifetimeLosingTrades}
                icon={<TrendingDown className="w-5 h-5 text-rose-400" />}
                trend="neutral"
              />
              <MetricCard
                label="Profit Factor"
                value={profitFactor === 999 ? '∞' : profitFactor.toFixed(2)}
                icon={<Award className="w-5 h-5 text-blue-400" />}
                trend={profitFactor >= 2 ? 'positive' : profitFactor >= 1 ? 'neutral' : 'negative'}
              />
            </div>
          </div>

          {/* Section 3: Preferences */}
          <div>
            <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-4 flex items-center gap-2">
              <Settings className="w-4 h-4" /> Preferences
            </h3>

            {/* Market Type Selector */}
            <div className="mb-6">
              <div className="flex items-center gap-2 mb-3">
                <Globe className="w-4 h-4 text-emerald-400" />
                <span className="text-xs text-slate-400 font-bold uppercase tracking-wider">Market Type</span>
              </div>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
                {[
                  { type: MarketType.US_STOCK, label: '美股', desc: 'US Stocks', icon: '🇺🇸' },
                  { type: MarketType.TW_STOCK, label: '台股', desc: 'Taiwan', icon: '🇹🇼' },
                  { type: MarketType.CRYPTO, label: '加密貨幣', desc: 'Crypto', icon: '₿' },
                  { type: MarketType.RANDOM, label: '隨機', desc: 'Random', icon: '🎲' },
                ].map((opt) => (
                  <button
                    key={opt.type}
                    onClick={() => actions.setMarketType(opt.type)}
                    className={`px-4 py-3 rounded-lg text-sm transition-all flex flex-col items-center gap-1 ${
                      userSettings.marketType === opt.type
                        ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30 border border-emerald-500'
                        : 'bg-slate-800/50 text-slate-400 hover:bg-slate-700/50 hover:text-slate-200 border border-slate-700/50'
                    }`}
                  >
                    <span className="text-xl">{opt.icon}</span>
                    <span className="font-bold">{opt.label}</span>
                    <span className="text-xs opacity-70">{opt.desc}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Tooltip Mode Selector */}
            <div>
              <div className="flex items-center gap-2 mb-3">
                <BarChart2 className="w-4 h-4 text-blue-400" />
                <span className="text-xs text-slate-400 font-bold uppercase tracking-wider">Tooltip Mode</span>
              </div>
              <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-2 inline-flex gap-1">
                {[
                  { mode: TooltipMode.COMPACT, label: 'Compact', desc: 'Top-Right' },
                  { mode: TooltipMode.TERMINAL, label: 'Terminal', desc: 'Top-Left' },
                  { mode: TooltipMode.OFF, label: 'Hidden', desc: 'Disabled' },
                ].map((opt) => (
                  <button
                    key={opt.mode}
                    onClick={() => actions.setTooltipMode(opt.mode)}
                    className={`px-6 py-3 rounded-lg text-sm transition-all flex flex-col items-center gap-1 min-w-[120px] ${
                      userSettings.tooltipMode === opt.mode
                        ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/30 border border-blue-500'
                        : 'text-slate-400 hover:bg-slate-700/50 hover:text-slate-200 border border-transparent'
                    }`}
                  >
                    <span className="font-bold">{opt.label}</span>
                    <span className="text-xs opacity-70">{opt.desc}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Section 4: Danger Zone */}
          <div className="pt-6 border-t border-slate-700/50">
            <h3 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-4 flex items-center gap-2">
              <AlertOctagon className="w-4 h-4" /> Danger Zone
            </h3>
            <button
              onClick={handleResetCash}
              className="w-full group relative overflow-hidden rounded-xl border border-rose-900/50 bg-gradient-to-r from-rose-950/30 to-rose-900/20 hover:from-rose-900/40 hover:to-rose-800/30 hover:border-rose-500/50 p-5 transition-all duration-300"
            >
              <div className="flex items-center justify-between relative z-10">
                <div className="flex items-center gap-4">
                  <div className="p-3 rounded-xl bg-rose-500/20 border border-rose-500/30 text-rose-400 group-hover:scale-110 transition-transform">
                    <RotateCcw className="w-5 h-5" />
                  </div>
                  <div className="text-left">
                    <div className="text-base font-bold text-rose-200 group-hover:text-white transition-colors">Reset Account</div>
                    <div className="text-xs text-rose-400/70 mt-0.5">Clear all trading history and restore initial balance</div>
                  </div>
                </div>
                <div className="text-rose-500 opacity-0 group-hover:opacity-100 transition-opacity">
                  <ArrowUpRight className="w-5 h-5" />
                </div>
              </div>
            </button>
          </div>

        </div>

        {/* Footer */}
        <div className="relative px-8 py-5 bg-slate-800/50 border-t border-slate-700/50 backdrop-blur-sm flex justify-between items-center">
          <div className="text-xs text-slate-500 font-mono flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-slate-600"></span>
            Session ID: {Date.now().toString(36).toUpperCase()}
          </div>
          <div className="text-xs text-slate-500 font-mono">
            TradeMaster Pro v2.5
          </div>
        </div>

      </div>
    </div>
  );
};

// MetricCard Component
const MetricCard = ({ label, value, icon, trend }: { label: string; value: string | number; icon: React.ReactNode; trend: 'positive' | 'negative' | 'neutral' }) => {
  const trendColors = {
    positive: 'border-emerald-500/30 bg-emerald-500/5',
    negative: 'border-rose-500/30 bg-rose-500/5',
    neutral: 'border-slate-700/50 bg-slate-800/30'
  };

  return (
    <div className={`border rounded-xl p-5 transition-all hover:scale-105 ${trendColors[trend]}`}>
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs text-slate-400 font-bold uppercase tracking-wider">{label}</span>
        {icon}
      </div>
      <div className="text-2xl font-mono font-bold text-white">{value}</div>
    </div>
  );
};