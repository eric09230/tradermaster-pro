import React from 'react';
import { OhlcData, TooltipMode } from '../types';

interface OHLCTooltipProps {
  data: OhlcData | null;
  mode: TooltipMode;
  ticker?: string;
}

const formatVolume = (volume: number): string => {
  if (volume >= 1_000_000) {
    return `${(volume / 1_000_000).toFixed(2)}M`;
  } else if (volume >= 1_000) {
    return `${(volume / 1_000).toFixed(2)}K`;
  }
  return volume.toString();
};

export const OHLCTooltip: React.FC<OHLCTooltipProps> = ({ data, mode, ticker = 'Stock' }) => {
  if (!data || mode === TooltipMode.OFF) return null;

  const isUp = data.close >= data.open;
  const change = data.close - data.open;
  const changePercent = (change / data.open) * 100;

  // --- 修改重點開始 ---
  if (mode === TooltipMode.COMPACT) {
    return (
      <div
        className="absolute top-2 right-20 z-30 pointer-events-none flex flex-col items-end"
        // 限制最大寬度為 85%，防止向左超出邊界，同時為右側價格刻度留出空間
        style={{ maxWidth: '85%' }}
      >
        <div className="bg-slate-900/80 backdrop-blur-md px-3 py-1.5 rounded-lg border border-slate-700/50 shadow-lg">
          {/*
             justify-end: 確保換行時靠右對齊
             gap-x-3: 增加數據間的水平間距
             text-[10px] sm:text-xs: 手機版字體更小
          */}
          <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1 text-[10px] sm:text-xs font-mono leading-tight">

            {/* Price Data Group */}
            <div className="flex items-center gap-2">
              <span className="text-slate-500">O</span>
              <span className="text-slate-200">{data.open.toFixed(2)}</span>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-slate-500">H</span>
              <span className="text-emerald-400">{data.high.toFixed(2)}</span>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-slate-500">L</span>
              <span className="text-rose-400">{data.low.toFixed(2)}</span>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-slate-500">C</span>
              <span className={isUp ? 'text-emerald-400' : 'text-rose-400'}>
                {data.close.toFixed(2)}
              </span>
            </div>

            {/* Stats Group (在新的一行或螢幕夠寬時在同一行) */}
            <div className="flex items-center gap-3 pl-2 border-l border-slate-700/50 ml-1">
              <div className="flex items-center gap-1.5">
                <span className="text-slate-500 hidden sm:inline">Vol</span>
                <span className="text-slate-300">{formatVolume(data.volume)}</span>
              </div>

              <span className={`font-bold ${isUp ? 'text-emerald-400' : 'text-rose-400'}`}>
                {changePercent > 0 ? '+' : ''}{changePercent.toFixed(2)}%
              </span>
            </div>

          </div>
        </div>
      </div>
    );
  }
  // --- 修改重點結束 ---

  // 終端機模式 (添加涨跌百分比显示)
  return (
    <div className="absolute top-2 left-2 z-30 bg-slate-900/80 backdrop-blur px-3 py-2 rounded border border-slate-700/50 pointer-events-none max-w-[90%]">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono">
        <span className={`font-bold ${isUp ? 'text-emerald-400' : 'text-rose-400'}`}>
          O {data.open.toFixed(2)}
        </span>
        <span className="text-emerald-400">
          H {data.high.toFixed(2)}
        </span>
        <span className="text-rose-400">
          L {data.low.toFixed(2)}
        </span>
        <span className={`font-bold ${isUp ? 'text-emerald-400' : 'text-rose-400'}`}>
          C {data.close.toFixed(2)}
        </span>
        <span className="text-slate-400">
          Vol {formatVolume(data.volume)}
        </span>
        <span className={`font-bold ${isUp ? 'text-emerald-400' : 'text-rose-400'}`}>
          {changePercent > 0 ? '+' : ''}{changePercent.toFixed(2)}%
        </span>
      </div>
    </div>
  );
};
