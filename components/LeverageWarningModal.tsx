import React from 'react';
import { AlertTriangle, TrendingUp, X } from 'lucide-react';

interface LeverageWarningModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  tradeValue: number;
  cash: number;
  symbol: string;
}

export const LeverageWarningModal: React.FC<LeverageWarningModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  tradeValue,
  cash,
  symbol
}) => {
  if (!isOpen) return null;

  const leverageRatio = tradeValue / cash;
  const riskThreshold = (100 / leverageRatio).toFixed(1);

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 backdrop-blur-sm">
      <div className="bg-slate-900 border border-amber-500/50 rounded-xl shadow-2xl w-96 p-5 transform transition-all scale-100">

        {/* Header */}
        <div className="flex items-center gap-3 mb-4 text-amber-500">
          <div className="p-2 bg-amber-500/20 rounded-lg">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-bold uppercase tracking-wide">High Leverage Warning</h2>
        </div>

        {/* Content */}
        <div className="space-y-4 mb-6">
          <p className="text-slate-300 text-sm leading-relaxed">
            此訂單總價值超過您的現金餘額。您正在使用槓桿進行交易，這將會放大您的潛在虧損。
          </p>

          <div className="bg-slate-800/50 rounded-lg p-3 space-y-2 border border-slate-700">
            <div className="flex justify-between text-xs">
              <span className="text-slate-400">現有資金 (Cash)</span>
              <span className="text-white font-mono">${cash.toLocaleString()}</span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-slate-400">訂單價值 (Value)</span>
              <span className="text-amber-400 font-mono font-bold">${tradeValue.toLocaleString()}</span>
            </div>
            <div className="pt-2 mt-2 border-t border-slate-700 flex justify-between items-center">
              <span className="text-slate-400 text-xs uppercase font-bold">Leverage Ratio</span>
              <span className="text-amber-500 font-mono font-bold text-sm flex items-center gap-1">
                <TrendingUp className="w-3 h-3" />
                {leverageRatio.toFixed(2)}x
              </span>
            </div>
          </div>

          <div className="p-3 bg-amber-900/20 rounded border border-amber-700/30">
            <p className="text-[10px] text-amber-200/80 leading-relaxed">
              ⚠️ 警告：因為使用了 {leverageRatio.toFixed(1)}倍槓桿，如果 {symbol} 價格反向波動
              <span className="font-bold text-white"> {riskThreshold}%</span>，
              您的帳戶資金將會歸零或觸發強制平倉 (Margin Call)。
            </p>
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-xs font-bold transition-colors"
          >
            CANCEL
          </button>
          <button
            onClick={onConfirm}
            className="flex-1 px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white rounded-lg text-xs font-bold shadow-lg shadow-amber-900/20 transition-all"
          >
            CONFIRM ORDER
          </button>
        </div>
      </div>
    </div>
  );
};
