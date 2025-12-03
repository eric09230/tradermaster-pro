import React from 'react';
import { createPortal } from 'react-dom';
import { X, AlertCircle } from 'lucide-react';
import { ActionType, CONSTANTS } from '../types';

interface InsufficientFundsModalProps {
  isOpen: boolean;
  onClose: () => void;
  action: ActionType;
  shares: number;
  price: number;
  availableCash: number;
}

export const InsufficientFundsModal: React.FC<InsufficientFundsModalProps> = ({
  isOpen,
  onClose,
  action,
  shares,
  price,
  availableCash
}) => {
  if (!isOpen) return null;

  const tradeValue = shares * price;
  const commission = tradeValue * CONSTANTS.COMMISSION_RATE;

  let requiredCash = 0;
  let shortfall = 0;
  let maxCapability = 0;
  let actionName = '';

  if (action === ActionType.BUY) {
    requiredCash = tradeValue + commission;
    shortfall = requiredCash - availableCash;
    maxCapability = availableCash / 1.001;
    actionName = '買入';
  } else if (action === ActionType.SHORT) {
    // ✅ 修正：做空只需支付 50% 額外保證金
    const marginRequired = tradeValue * 0.5;
    requiredCash = marginRequired + commission;
    shortfall = requiredCash - availableCash;
    maxCapability = availableCash / (0.5 + CONSTANTS.COMMISSION_RATE);
    actionName = '做空';
  }

  return createPortal(
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-[100000]">
      <div className="bg-slate-800 border border-slate-700 rounded-lg shadow-2xl w-[400px] max-w-[90vw]">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-slate-700">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-5 h-5 text-rose-400" />
            <h2 className="text-sm font-bold text-rose-400 uppercase tracking-wide">資金不足</h2>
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
          {/* Operation */}
          <div className="bg-slate-900/50 rounded p-2.5 border border-slate-700">
            <div className="text-[9px] text-slate-400 uppercase font-bold mb-1.5">操作</div>
            <div className="text-[11px] font-mono text-white">
              {actionName} {shares} 股 (${tradeValue.toFixed(0)})
            </div>
          </div>

          {/* Financials */}
          <div className="bg-rose-900/20 rounded p-2.5 border border-rose-700/50 space-y-1.5 text-[10px]">
            <div className="flex justify-between">
              <span className="text-slate-400">需要現金:</span>
              <span className="font-mono text-white">
                ${requiredCash.toFixed(0)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">可用現金:</span>
              <span className="font-mono text-white">${availableCash.toFixed(0)}</span>
            </div>
            <div className="flex justify-between font-bold border-t border-rose-700/50 pt-1.5">
              <span className="text-rose-400">不足金額:</span>
              <span className="font-mono text-rose-400">${shortfall.toFixed(0)}</span>
            </div>
          </div>

          {/* Explanation */}
          <div className="bg-blue-900/20 rounded p-2.5 border border-blue-700/50">
            <div className="text-[9px] text-blue-400 mb-1">說明</div>
            <div className="text-[10px] text-slate-300 leading-relaxed">
              {action === ActionType.SHORT
                ? '做空需支付 50% 額外保證金 + 手續費（另外 100% 來自賣出收益）'
                : '買入需要 100% 現金 + 手續費'}
            </div>
            <div className="text-[10px] text-slate-400 mt-1.5 font-mono">
              您的最大{actionName}能力：${maxCapability.toFixed(0)}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-700">
          <button
            onClick={onClose}
            className="w-full py-2 rounded bg-blue-600 hover:bg-blue-500 text-white font-bold text-[10px] uppercase tracking-wide transition-all"
          >
            確定
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
