import React from 'react';
import { createPortal } from 'react-dom';
import { X, AlertTriangle } from 'lucide-react';
import { CONSTANTS } from '../types';

interface ShortAdjustmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  originalShares: number;
  adjustedShares: number;
  price: number;
  availableCash: number;
}

export const ShortAdjustmentModal: React.FC<ShortAdjustmentModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  originalShares,
  adjustedShares,
  price,
  availableCash
}) => {
  if (!isOpen) return null;

  const originalValue = originalShares * price;
  const adjustedValue = adjustedShares * price;

  // ✅ 修正：做空只需支付 50% 額外保證金
  const originalMargin = originalValue * 0.5;
  const originalCommission = originalValue * CONSTANTS.COMMISSION_RATE;
  const originalRequired = originalMargin + originalCommission;
  const originalShortfall = originalRequired - availableCash;

  const adjustedMargin = adjustedValue * 0.5;
  const adjustedCommission = adjustedValue * CONSTANTS.COMMISSION_RATE;
  const adjustedRequired = adjustedMargin + adjustedCommission;

  return createPortal(
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[100000]">
      <div className="bg-slate-800 border border-slate-700 rounded-lg shadow-2xl w-[420px] max-w-[90vw]">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-slate-700">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-amber-400" />
            <h2 className="text-sm font-bold text-amber-400 uppercase tracking-wide">空單金額已自動調整</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded hover:bg-slate-700 transition-colors"
          >
            <X className="w-4 h-4 text-slate-400 hover:text-white" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 space-y-3">
          {/* Adjustment Summary */}
          <div className="bg-amber-900/20 rounded p-2.5 border border-amber-700/50">
            <div className="space-y-1.5 text-[11px]">
              <div className="flex justify-between">
                <span className="text-slate-400">原金額:</span>
                <span className="font-mono text-white line-through">
                  ${originalValue.toFixed(0)} ({originalShares} 股)
                </span>
              </div>
              <div className="flex justify-between font-bold">
                <span className="text-amber-400">調整為:</span>
                <span className="font-mono text-amber-400">
                  ${adjustedValue.toFixed(0)} ({adjustedShares} 股)
                </span>
              </div>
            </div>
          </div>

          {/* Divider */}
          <div className="border-t border-slate-700"></div>

          {/* Fund Status */}
          <div className="space-y-2">
            <div className="text-[9px] text-slate-400 uppercase font-bold">資金狀況</div>

            <div className="bg-slate-900/50 rounded p-2.5 text-[10px]">
              <div className="flex justify-between mb-1.5">
                <span className="text-slate-400">可用現金:</span>
                <span className="font-mono text-white">${availableCash.toFixed(0)}</span>
              </div>
            </div>

            {/* Original Plan */}
            <div className="bg-rose-900/20 rounded p-2.5 border border-rose-700/50 text-[10px]">
              <div className="text-rose-400 font-bold mb-1">原計劃需要:</div>
              <div className="space-y-1 text-slate-300">
                <div className="flex justify-between">
                  <span>額外保證金 (50%):</span>
                  <span className="font-mono">${originalMargin.toFixed(0)}</span>
                </div>
                <div className="flex justify-between">
                  <span>手續費:</span>
                  <span className="font-mono">${originalCommission.toFixed(2)}</span>
                </div>
                <div className="flex justify-between font-bold border-t border-rose-700/50 pt-1 mt-1">
                  <span className="text-rose-400">❌ 不足:</span>
                  <span className="font-mono text-rose-400">${originalShortfall.toFixed(0)}</span>
                </div>
              </div>
            </div>

            {/* Adjusted Plan */}
            <div className="bg-emerald-900/20 rounded p-2.5 border border-emerald-700/50 text-[10px]">
              <div className="text-emerald-400 font-bold mb-1">調整後需要:</div>
              <div className="space-y-1 text-slate-300">
                <div className="flex justify-between">
                  <span>額外保證金 (50%):</span>
                  <span className="font-mono">${adjustedMargin.toFixed(0)}</span>
                </div>
                <div className="flex justify-between">
                  <span>手續費:</span>
                  <span className="font-mono">${adjustedCommission.toFixed(2)}</span>
                </div>
                <div className="flex justify-between font-bold border-t border-emerald-700/50 pt-1 mt-1">
                  <span className="text-emerald-400">✅ 符合資金</span>
                  <span className="font-mono text-emerald-400">${adjustedRequired.toFixed(0)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Divider */}
          <div className="border-t border-slate-700"></div>

          {/* Explanation */}
          <div className="bg-blue-900/20 rounded p-2.5 border border-blue-700/50">
            <div className="text-[9px] text-blue-400 mb-1">💡 說明</div>
            <div className="text-[10px] text-slate-300 leading-relaxed">
              做空需支付 50% 額外保證金 + 手續費，已為您調整至最大可執行金額
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-700 flex gap-2">
          <button
            onClick={onClose}
            className="flex-1 py-2 rounded bg-slate-700 hover:bg-slate-600 text-white font-bold text-[10px] uppercase tracking-wide transition-all"
          >
            取消
          </button>
          <button
            onClick={onConfirm}
            className="flex-1 py-2 rounded bg-amber-600 hover:bg-amber-500 text-white font-bold text-[10px] uppercase tracking-wide transition-all"
          >
            確定執行
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
