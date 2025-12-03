// src/components/StrategyPanel.tsx

import React from 'react';
import { useGameStore } from '../store/gameStore';
import { X, Shield, Clock, TrendingUp, AlertTriangle, Target, Zap, DollarSign, Percent } from 'lucide-react';
import { StrategyType } from '../types';

interface StrategyPanelProps {
    isOpen: boolean;
    onClose: () => void;
}

export const StrategyPanel: React.FC<StrategyPanelProps> = ({ isOpen, onClose }) => {
    const { strategySettings, actions } = useGameStore();

    if (!isOpen) return null;

    // Helper to update settings
    const update = (key: keyof typeof strategySettings, value: any) => {
        actions.setStrategySettings({ [key]: value });
    };

    const updateNested = (parent: 'stopLoss' | 'takeProfit' | 'trailingStop' | 'timeExit', key: string, value: any) => {
        actions.setStrategySettings({
            [parent]: { ...strategySettings[parent], [key]: value }
        });
    };

    // Calculate Visual R:R Widths
    const totalRange = strategySettings.stopLoss.value + strategySettings.takeProfit.value;
    const slWidth = (strategySettings.stopLoss.value / totalRange) * 100;
    const tpWidth = (strategySettings.takeProfit.value / totalRange) * 100;

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            {/* Backdrop */}
            <div
                className="absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
                onClick={onClose}
            />

            {/* Main Panel */}
            <div className="relative w-full max-w-md bg-[#0f1115] border border-zinc-800 rounded-2xl shadow-2xl shadow-black overflow-hidden animate-in fade-in zoom-in-95 duration-200">

                {/* Header */}
                <div className="px-5 py-4 border-b border-white/5 flex items-center justify-between bg-[#12141a]">
                    <div className="flex items-center gap-2.5">
                        <div className={`p-2 rounded-lg transition-colors ${strategySettings.isActive ? 'bg-indigo-500/20 text-indigo-400' : 'bg-zinc-800 text-zinc-500'}`}>
                            <Shield className="w-5 h-5" />
                        </div>
                        <div>
                            <h2 className="text-sm font-bold text-white uppercase tracking-wide">Auto-Trade Strategy</h2>
                            <div className="flex items-center gap-1.5 mt-0.5">
                                <div className={`w-1.5 h-1.5 rounded-full ${strategySettings.isActive ? 'bg-emerald-500 animate-pulse' : 'bg-zinc-600'}`} />
                                <span className="text-[10px] text-zinc-400 font-mono">
                                    {strategySettings.isActive ? 'SYSTEM ARMED' : 'SYSTEM DISARMED'}
                                </span>
                            </div>
                        </div>
                    </div>

                    <div className="flex items-center gap-3">
                        {/* Master Switch */}
                        <label className="relative inline-flex items-center cursor-pointer">
                            <input
                                type="checkbox"
                                className="sr-only peer"
                                checked={strategySettings.isActive}
                                onChange={(e) => update('isActive', e.target.checked)}
                            />
                            <div className="w-9 h-5 bg-zinc-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-indigo-600"></div>
                        </label>
                        <button onClick={onClose} className="p-1.5 hover:bg-white/10 rounded-full text-zinc-500 hover:text-white transition-colors">
                            <X className="w-5 h-5" />
                        </button>
                    </div>
                </div>

                {/* Content */}
                <div className={`p-5 space-y-6 ${!strategySettings.isActive ? 'opacity-50 pointer-events-none grayscale' : ''} transition-all duration-300`}>

                    {/* Strategy Type Selector */}
                    <div className="bg-zinc-900/50 rounded-xl p-3 border border-white/5">
                        <div className="text-[10px] uppercase font-bold text-zinc-500 mb-2">Calculation Mode</div>
                        <div className="grid grid-cols-2 gap-2">
                            <button
                                onClick={() => update('type', StrategyType.PERCENT)}
                                className={`flex items-center justify-center gap-2 py-2 rounded-lg font-bold text-[11px] transition-all ${
                                    strategySettings.type === StrategyType.PERCENT
                                        ? 'bg-indigo-600 text-white shadow-lg'
                                        : 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700'
                                }`}
                            >
                                <Percent className="w-3.5 h-3.5" />
                                <span>PRICE %</span>
                            </button>
                            <button
                                onClick={() => update('type', StrategyType.DOLLAR)}
                                className={`flex items-center justify-center gap-2 py-2 rounded-lg font-bold text-[11px] transition-all ${
                                    strategySettings.type === StrategyType.DOLLAR
                                        ? 'bg-emerald-600 text-white shadow-lg'
                                        : 'bg-zinc-800 text-zinc-400 hover:bg-zinc-700'
                                }`}
                            >
                                <DollarSign className="w-3.5 h-3.5" />
                                <span>POSITION %</span>
                            </button>
                        </div>
                        <div className="mt-2 text-[9px] text-zinc-500 leading-relaxed">
                            {strategySettings.type === StrategyType.PERCENT ? (
                                <span>💡 Based on <strong className="text-blue-400">price movement</strong> (e.g., 2% price drop = stop loss)</span>
                            ) : (
                                <span>💡 Based on <strong className="text-emerald-400">position value</strong> (e.g., 2% of $10k = $200 loss = stop)</span>
                            )}
                        </div>
                    </div>

                    {/* Visual Risk/Reward Bar */}
                    <div className="bg-zinc-900/50 rounded-xl p-3 border border-white/5">
                        <div className="flex justify-between text-[10px] uppercase font-bold text-zinc-500 mb-2">
                            <span>Stop Loss ({strategySettings.stopLoss.value}%)</span>
                            <span>Take Profit ({strategySettings.takeProfit.value}%)</span>
                        </div>
                        <div className="h-2 w-full bg-zinc-800 rounded-full overflow-hidden flex relative">
                            <div className="h-full bg-rose-500 transition-all duration-500" style={{ width: `${slWidth}%` }} />
                            <div className="w-0.5 h-full bg-white z-10" /> {/* Center Marker */}
                            <div className="h-full bg-emerald-500 transition-all duration-500" style={{ width: `${tpWidth}%` }} />
                        </div>
                        <div className="flex justify-between text-[10px] font-mono text-zinc-400 mt-1.5">
                            <span className="text-rose-400">1.0 R</span>
                            <span className="text-emerald-400">{(strategySettings.takeProfit.value / strategySettings.stopLoss.value).toFixed(1)} R</span>
                        </div>
                    </div>

                    {/* Settings Grid */}
                    <div className="grid gap-4">

                        {/* 1. Stop Loss */}
                        <SettingCard
                            icon={<AlertTriangle className="w-4 h-4 text-rose-500" />}
                            title="Stop Loss"
                            active={strategySettings.stopLoss.enabled}
                            onToggle={(v: boolean) => updateNested('stopLoss', 'enabled', v)}
                        >
                            <div className="flex items-center gap-2">
                                <NumberInput
                                    value={strategySettings.stopLoss.value}
                                    onChange={(v) => updateNested('stopLoss', 'value', v)}
                                    step={0.1}
                                />
                                <span className="text-xs font-bold text-zinc-500">%</span>
                            </div>
                        </SettingCard>

                        {/* 2. Take Profit */}
                        <SettingCard
                            icon={<Target className="w-4 h-4 text-emerald-500" />}
                            title="Take Profit"
                            active={strategySettings.takeProfit.enabled}
                            onToggle={(v: boolean) => updateNested('takeProfit', 'enabled', v)}
                        >
                            <div className="flex items-center gap-2">
                                <NumberInput
                                    value={strategySettings.takeProfit.value}
                                    onChange={(v) => updateNested('takeProfit', 'value', v)}
                                    step={0.5}
                                />
                                <span className="text-xs font-bold text-zinc-500">%</span>
                            </div>
                        </SettingCard>

                        {/* 3. Trailing Stop */}
                        <SettingCard
                            icon={<TrendingUp className="w-4 h-4 text-amber-500" />}
                            title="Trailing Stop"
                            active={strategySettings.trailingStop.enabled}
                            onToggle={(v: boolean) => updateNested('trailingStop', 'enabled', v)}
                            desc="Moves SL with price"
                        >
                            <div className="flex items-center gap-2">
                                <span className="text-[10px] text-zinc-500 font-mono uppercase mr-1">Trail</span>
                                <NumberInput
                                    value={strategySettings.trailingStop.value}
                                    onChange={(v) => updateNested('trailingStop', 'value', v)}
                                    step={0.1}
                                />
                                <span className="text-xs font-bold text-zinc-500">%</span>
                            </div>
                        </SettingCard>

                        {/* 4. Time Exit */}
                        <SettingCard
                            icon={<Clock className="w-4 h-4 text-blue-500" />}
                            title="Time Exit"
                            active={strategySettings.timeExit.enabled}
                            onToggle={(v: boolean) => updateNested('timeExit', 'enabled', v)}
                            desc="Close after N candles"
                        >
                            <div className="flex items-center gap-2">
                                <NumberInput
                                    value={strategySettings.timeExit.candles}
                                    onChange={(v) => updateNested('timeExit', 'candles', v)}
                                    step={1}
                                    min={1}
                                />
                                <span className="text-[10px] font-bold text-zinc-500 uppercase">Bars</span>
                            </div>
                        </SettingCard>

                    </div>

                    {/* Info Footer */}
                    <div className="text-[10px] text-zinc-500 text-center leading-relaxed px-4">
                        Bracket orders are automatically placed upon entry. <br />
                        Moving parts (Trailing/Time) are evaluated on candle close.
                    </div>

                </div>
            </div>
        </div>
    );
};

// --- Sub-components ---

const SettingCard = ({ icon, title, active, onToggle, children, desc }: any) => (
    <div className={`flex items-center justify-between p-3 rounded-xl border transition-all ${active ? 'bg-zinc-900/80 border-white/10 shadow-sm' : 'bg-transparent border-transparent opacity-60 hover:bg-white/[0.02]'}`}>
        <div className="flex items-center gap-3">
            <div className={`p-2 rounded-lg ${active ? 'bg-black/40' : 'bg-transparent'}`}>
                {icon}
            </div>
            <div>
                <div className="text-xs font-bold text-zinc-200">{title}</div>
                {desc && <div className="text-[9px] text-zinc-500">{desc}</div>}
            </div>
        </div>

        <div className="flex items-center gap-4">
            {active && children}

            <label className="relative inline-flex items-center cursor-pointer">
                <input
                    type="checkbox"
                    className="sr-only peer"
                    checked={active}
                    onChange={(e) => onToggle(e.target.checked)}
                />
                <div className="w-7 h-4 bg-zinc-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-indigo-500"></div>
            </label>
        </div>
    </div>
);

const NumberInput = ({ value, onChange, step = 0.1, min = 0 }: any) => (
    <input
        type="number"
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        step={step}
        min={min}
        className="w-14 bg-black/50 border border-zinc-700 rounded px-2 py-1 text-right text-xs font-mono text-white focus:outline-none focus:border-indigo-500 transition-colors"
    />
);