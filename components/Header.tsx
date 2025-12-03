
import React, { useState } from 'react';
import { useGameStore } from '../store/gameStore';
import { TrendingUp, TrendingDown, DollarSign, Wallet, RefreshCw, Briefcase, Activity, User, Trophy } from 'lucide-react';
import { calculateEquity } from '../utils/market';
import { formatPrice } from '../utils/format';
import { AccountPanel } from './AccountPanel';
import { AchievementsPanel } from './AchievementsPanel';
import { CONSTANTS } from '../types';

export const Header: React.FC = () => {
  const [showAccountPanel, setShowAccountPanel] = useState(false);
  const [showAchievementsPanel, setShowAchievementsPanel] = useState(false);
  const { cash, shares, avgEntryPrice, fullData, currentIndex, initialCash, realizedPnL, currentStock, achievementState, actions } = useGameStore();
  const currentPrice = fullData[currentIndex]?.close || 0;

  // Calculate candle progress (subtract initial history to show playable progress)
  const playableIndex = currentIndex - CONSTANTS.INITIAL_HISTORY_COUNT;
  const totalPlayable = fullData.length - CONSTANTS.INITIAL_HISTORY_COUNT;
  const candleProgress = `${Math.max(0, playableIndex)}/${totalPlayable}`;
  
  const equity = calculateEquity(cash, shares, currentPrice, avgEntryPrice);
  const totalReturn = ((equity - initialCash) / initialCash) * 100;
  
  // Position Stats
  const hasPosition = Math.abs(shares) > 0.0001;
  const unrealizedPnL = hasPosition ? (shares > 0 ? (currentPrice - avgEntryPrice) * shares : (avgEntryPrice - currentPrice) * Math.abs(shares)) : 0;

  // Achievement Stats
  const unlockedCount = Object.values(achievementState.achievements).filter(a => a.unlocked).length;
  const hasNewAchievements = achievementState.newlyUnlocked.length > 0;

  return (
    <>
      <header className="h-16 border-b border-slate-800 bg-slate-900/50 backdrop-blur flex items-center justify-between px-6 shrink-0 z-30 relative">
        <div className="flex items-center space-x-3">
          <div className="bg-blue-600 p-2 rounded-lg">
            <TrendingUp className="w-5 h-5 text-white" />
          </div>
          <div className="flex flex-col">
            <h1 className="text-lg font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-400 to-emerald-400 leading-none hidden md:block">
              TradeMaster Pro
            </h1>
            {currentStock && (
              <div className="flex items-center gap-2 mt-0.5">
                <span className="text-xs font-mono font-bold text-blue-400">{currentStock}</span>
                <span className="text-[10px] text-slate-500">•</span>
                <span className="text-[10px] font-mono text-slate-400">{candleProgress}</span>
              </div>
            )}
          </div>

          <button
            onClick={actions.handleNewStock}
            className="ml-2 flex items-center space-x-1 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 rounded text-xs text-slate-300 font-bold transition-colors border border-slate-700"
            title="Switch Stock / New Game"
          >
            <RefreshCw className="w-3 h-3" />
            <span>NEW STOCK</span>
          </button>
        </div>

      {/* Center: Position Stats */}
      <div className={`hidden lg:flex items-center space-x-4 px-4 py-1 rounded-lg border transition-all ${hasPosition ? 'bg-slate-800/50 border-slate-700' : 'border-transparent'}`}>
         {!hasPosition ? (
            <div className="flex items-center text-slate-500 text-xs font-mono">
               <Briefcase className="w-3 h-3 mr-2" />
               NO ACTIVE POSITION
            </div>
         ) : (
            <>
               <StatItem 
                 label={shares > 0 ? "LONG SHARES" : "SHORT SHARES"} 
                 value={Math.abs(shares)} 
                 format="number"
                 compact
               />
               <div className="h-6 w-px bg-slate-700"></div>
               <StatItem 
                 label="AVG PRICE" 
                 value={avgEntryPrice} 
                 format="currency"
                 compact
               />
               <div className="h-6 w-px bg-slate-700"></div>
               <StatItem 
                 label="OPEN P&L" 
                 value={unrealizedPnL} 
                 format="currency"
                 colored
                 compact
               />
            </>
         )}
      </div>

        <div className="flex items-center space-x-6">
          <StatItem
            label="Realized P&L"
            value={realizedPnL}
            format="currency"
            colored
          />
          <div className="h-8 w-px bg-slate-700"></div>
          <StatItem
            label="Total Equity"
            value={equity}
            format="currency"
            icon={<Wallet className="w-4 h-4" />}
          />
          <StatItem
            label="Return"
            value={totalReturn}
            format="percentage"
            colored
          />

          {/* Achievements Button */}
          <div className="h-8 w-px bg-slate-700"></div>
          <button
            onClick={() => setShowAchievementsPanel(true)}
            className="relative flex items-center space-x-2 px-3 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors"
            title="Achievements"
          >
            <Trophy className="w-4 h-4 text-amber-400" />
            <span className="text-sm font-semibold text-slate-300 hidden lg:block">
              {unlockedCount}/20
            </span>
            {hasNewAchievements && (
              <span className="absolute -top-1 -right-1 w-3 h-3 bg-red-500 rounded-full border-2 border-slate-900 animate-pulse" />
            )}
          </button>

          {/* Account Button */}
          <button
            onClick={() => setShowAccountPanel(true)}
            className="flex items-center space-x-2 px-3 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-lg transition-colors"
            title="帳戶管理"
          >
            <User className="w-4 h-4 text-slate-400" />
            <span className="text-sm font-semibold text-slate-300 hidden lg:block">帳戶</span>
          </button>
        </div>
      </header>

      <AccountPanel isOpen={showAccountPanel} onClose={() => setShowAccountPanel(false)} />
      <AchievementsPanel isOpen={showAchievementsPanel} onClose={() => setShowAchievementsPanel(false)} />
    </>
  );
};

const StatItem = ({ label, value, format, colored, icon, compact }: any) => {
  const isPositive = value >= 0;
  let displayValue = formatPrice(value);

  if (format === 'currency') displayValue = '$' + formatPrice(Math.abs(value));
  if (format === 'percentage') displayValue = Math.abs(value).toFixed(2) + '%';
  if (format === 'number') displayValue = Math.abs(value).toLocaleString('en-US');

  const colorClass = colored
    ? (isPositive ? 'text-emerald-400' : 'text-rose-500')
    : 'text-slate-100';

  if (compact) {
     return (
        <div className="flex flex-col">
           <span className="text-[9px] uppercase tracking-wider text-slate-500 font-bold leading-tight">{label}</span>
           <span className={`text-sm font-mono font-bold leading-tight ${colorClass}`}>
             {value < 0 && '-'}{displayValue}
           </span>
        </div>
     )
  }

  return (
    <div className="flex flex-col items-end">
      <span className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold mb-0.5">{label}</span>
      <div className={`flex items-center space-x-1 font-mono text-lg leading-none ${colorClass}`}>
        {colored && (isPositive ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />)}
        <span>{value < 0 && '-'}{displayValue}</span>
      </div>
    </div>
  );
};
