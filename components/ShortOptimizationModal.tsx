import React, { useState } from 'react';
import { TrendingDown, Info, AlertCircle } from 'lucide-react';

interface ShortOptimizationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUseCurrentAmount: () => void;
  onUseMaxAmount: () => void;
  currentAmount: number;
  maxAmount: number;
  currentShares: number;
  maxShares: number;
  price: number;
  cash: number;
}

export const ShortOptimizationModal: React.FC<ShortOptimizationModalProps> = ({
  isOpen,
  onClose,
  onUseCurrentAmount,
  onUseMaxAmount,
  currentAmount,
  maxAmount,
  currentShares,
  maxShares,
  price,
  cash
}) => {
  const [dontShowAgain, setDontShowAgain] = useState(false);

  if (!isOpen) return null;

  const handleUseCurrentAmount = () => {
    if (dontShowAgain) {
      localStorage.setItem('shortOptimizationDismissed', 'true');
    }
    onUseCurrentAmount();
    onClose();
  };

  const handleUseMaxAmount = () => {
    if (dontShowAgain) {
      localStorage.setItem('shortOptimizationDismissed', 'true');
    }
    onUseMaxAmount();
    onClose();
  };

  const leverageRatio = maxAmount / cash;
  const additionalShares = maxShares - currentShares;
  const additionalMargin = (maxAmount - currentAmount) * 0.5;

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[100000] backdrop-blur-sm">
      <div className="bg-slate-900 border border-amber-500/30 rounded-lg shadow-2xl w-[480px] max-h-[90vh] overflow-y-auto animate-in fade-in zoom-in-95 duration-200">

        {/* Header */}
        <div className="bg-gradient-to-r from-amber-600/20 to-amber-500/10 border-b border-amber-500/30 p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-amber-500/20 flex items-center justify-center">
              <TrendingDown className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-amber-400">做空槓桿優化提示</h2>
              <p className="text-xs text-slate-400 mt-0.5">Short Leverage Optimization</p>
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="p-4 space-y-4">

          {/* Info Banner */}
          <div className="bg-blue-500/10 border border-blue-500/30 rounded-lg p-3 flex gap-2">
            <Info className="w-4 h-4 text-blue-400 flex-shrink-0 mt-0.5" />
            <div className="text-xs text-slate-300 leading-relaxed">
              <strong className="text-blue-400">做空自帶 2 倍槓桿：</strong>
              您可以用 ${cash.toFixed(0)} 現金做空約 ${maxAmount.toFixed(0)} 的股票（{leverageRatio.toFixed(1)}x 槓桿）
            </div>
          </div>

          {/* Comparison Table */}
          <div className="grid grid-cols-2 gap-3">
            {/* Current Amount */}
            <div className="bg-slate-800/50 border border-slate-700 rounded-lg p-3">
              <div className="text-xs text-slate-400 font-semibold uppercase mb-2">當前金額</div>
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-400">做空金額:</span>
                  <span className="font-mono text-white">${currentAmount.toFixed(0)}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-slate-400">股數:</span>
                  <span className="font-mono text-white">{currentShares} 股</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-slate-400">所需保證金:</span>
                  <span className="font-mono text-emerald-400">${(currentAmount * 0.5).toFixed(0)}</span>
                </div>
              </div>
            </div>

            {/* Max Amount */}
            <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-3">
              <div className="text-xs text-amber-400 font-semibold uppercase mb-2">最大金額 (推薦)</div>
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-400">做空金額:</span>
                  <span className="font-mono text-amber-400">${maxAmount.toFixed(0)}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-slate-400">股數:</span>
                  <span className="font-mono text-amber-400">{maxShares} 股</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-slate-400">所需保證金:</span>
                  <span className="font-mono text-emerald-400">${(maxAmount * 0.5).toFixed(0)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Benefits */}
          <div className="bg-slate-800/30 rounded-lg p-3 border border-slate-700">
            <div className="text-xs font-semibold text-slate-300 mb-2">💡 調整到最大的好處：</div>
            <div className="space-y-1 text-xs text-slate-400">
              <div className="flex items-start gap-2">
                <span className="text-emerald-400 flex-shrink-0">✓</span>
                <span>額外做空 <strong className="text-white">{additionalShares} 股</strong>（價值 ${(additionalShares * price).toFixed(0)}）</span>
              </div>
              <div className="flex items-start gap-2">
                <span className="text-emerald-400 flex-shrink-0">✓</span>
                <span>只需額外 <strong className="text-white">${additionalMargin.toFixed(0)}</strong> 保證金</span>
              </div>
              <div className="flex items-start gap-2">
                <span className="text-emerald-400 flex-shrink-0">✓</span>
                <span>充分利用做空的 <strong className="text-amber-400">2 倍槓桿</strong> 優勢</span>
              </div>
            </div>
          </div>

          {/* Warning */}
          <div className="bg-rose-500/10 border border-rose-500/30 rounded-lg p-3 flex gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400 flex-shrink-0 mt-0.5" />
            <div className="text-xs text-slate-300 leading-relaxed">
              <strong className="text-rose-400">風險提示：</strong>
              槓桿會放大盈虧。做空 ${maxAmount.toFixed(0)} 時，價格上漲 1% = 虧損 ${(maxAmount * 0.01).toFixed(0)}
            </div>
          </div>

          {/* Don't Show Again Checkbox */}
          <label className="flex items-center gap-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={dontShowAgain}
              onChange={(e) => setDontShowAgain(e.target.checked)}
              className="w-4 h-4 rounded border-slate-600 bg-slate-800 text-blue-600 focus:ring-2 focus:ring-blue-500 focus:ring-offset-0 cursor-pointer"
            />
            <span className="text-xs text-slate-400">不再顯示此提示（可在設定中恢復）</span>
          </label>
        </div>

        {/* Footer Buttons */}
        <div className="border-t border-slate-800 p-4 flex gap-2">
          <button
            onClick={handleUseCurrentAmount}
            className="flex-1 py-2.5 px-4 rounded-lg border border-slate-600 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white font-semibold text-sm transition-all"
          >
            使用當前金額
            <div className="text-xs text-slate-500 font-normal mt-0.5">${currentAmount.toFixed(0)}</div>
          </button>
          <button
            onClick={handleUseMaxAmount}
            className="flex-1 py-2.5 px-4 rounded-lg bg-gradient-to-r from-amber-600 to-amber-500 hover:from-amber-500 hover:to-amber-400 text-white font-bold text-sm shadow-lg shadow-amber-600/30 transition-all"
          >
            調整到最大 ⚡
            <div className="text-xs text-amber-100 font-normal mt-0.5">${maxAmount.toFixed(0)}</div>
          </button>
        </div>
      </div>
    </div>
  );
};
