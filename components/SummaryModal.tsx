
import React from 'react';
import { useGameStore } from '../store/gameStore';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { RotateCcw, Trophy, TrendingUp, PieChart, Target, ArrowRight } from 'lucide-react';

export const SummaryModal: React.FC = () => {
  const { isGameOver, gameResult, equityHistory, actions } = useGameStore();

  if (!isGameOver || !gameResult) return null;

  const isWin = gameResult.totalReturn > 0;
  const beatMarket = gameResult.totalReturn > gameResult.benchmarkReturn;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in duration-300">
      <div className="bg-slate-900 border border-slate-700 rounded-2xl w-full max-w-4xl overflow-hidden shadow-2xl">
        <div className="p-8 border-b border-slate-800 flex justify-between items-start">
          <div>
            <h2 className="text-3xl font-bold text-white mb-2">Trading Session Complete</h2>
            <p className="text-slate-400">Here is how your portfolio performed against the market.</p>
          </div>
          <div className={`px-4 py-2 rounded-lg font-bold ${isWin ? 'bg-emerald-500/20 text-emerald-400' : 'bg-rose-500/20 text-rose-400'}`}>
            {isWin ? 'PROFITABLE' : 'NET LOSS'}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 p-8 bg-slate-950/50">
           <div className="space-y-6">
              {/* Primary Stats */}
              <div className="grid grid-cols-2 gap-4">
                  <div className="bg-slate-800/50 p-4 rounded-xl border border-slate-700">
                    <span className="text-slate-500 text-xs font-bold tracking-wider uppercase">Your Return</span>
                    <div className={`text-2xl font-mono font-bold mt-1 ${gameResult.totalReturn >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {gameResult.totalReturn > 0 && '+'}{gameResult.totalReturn.toFixed(2)}%
                    </div>
                  </div>
                  <div className="bg-slate-800/50 p-4 rounded-xl border border-slate-700">
                    <span className="text-slate-500 text-xs font-bold tracking-wider uppercase">Market Benchmark</span>
                    <div className="text-2xl font-mono font-bold mt-1 text-blue-400">
                      {gameResult.benchmarkReturn > 0 && '+'}{gameResult.benchmarkReturn.toFixed(2)}%
                    </div>
                  </div>
              </div>

              {/* Detailed Stats */}
              <div className="grid grid-cols-3 gap-2">
                 <DetailStat label="Realized P&L" value={`$${gameResult.realizedPnL.toFixed(0)}`} icon={<TrendingUp className="w-3 h-3" />} />
                 <DetailStat label="Win Rate" value={`${gameResult.winRate.toFixed(1)}%`} icon={<PieChart className="w-3 h-3" />} />
                 <DetailStat label="Trades" value={gameResult.tradesCount} icon={<Target className="w-3 h-3" />} />
              </div>

              <div className={`p-6 rounded-xl border ${beatMarket ? 'border-emerald-500/30 bg-emerald-500/5' : 'border-slate-700 bg-slate-800/30'}`}>
                <div className="flex items-center space-x-3 mb-2">
                  {beatMarket ? <Trophy className="w-6 h-6 text-emerald-400" /> : <TrendingUp className="w-6 h-6 text-slate-400" />}
                  <h3 className="font-bold text-lg text-slate-200">
                    {beatMarket ? 'You Beat The Market!' : 'Market Outperformed You'}
                  </h3>
                </div>
                <p className="text-slate-400 text-sm leading-relaxed">
                  {beatMarket 
                    ? "Exceptional work. Your active trading strategy generated higher alpha than a passive approach."
                    : "Passive indexing would have yielded better results this time. Consider adjusting your risk management."}
                </p>
              </div>
           </div>

           {/* Equity Curve */}
           <div className="h-64 md:h-auto min-h-[250px] bg-slate-900 rounded-xl border border-slate-800 p-2 flex flex-col">
              <div className="flex-1">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={equityHistory}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="time" hide />
                    <YAxis domain={['auto', 'auto']} stroke="#475569" fontSize={10} tickFormatter={(val) => `$${val/1000}k`} />
                    <Tooltip 
                      contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', color: '#f1f5f9' }}
                      formatter={(value: number) => [`$${value.toFixed(0)}`, 'Equity']}
                    />
                    <Line 
                      type="monotone" 
                      dataKey="equity" 
                      stroke="#3b82f6" 
                      strokeWidth={2} 
                      dot={false}
                      activeDot={{ r: 4 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <div className="text-center mt-2 text-xs text-slate-500 font-mono">Equity Curve</div>
           </div>
        </div>

        <div className="p-6 border-t border-slate-800 flex justify-between items-center">
          <button
            onClick={() => {
              if (confirm('⚠️ Reset Account\n\nThis will reset your cash to $10,000 and clear all history.\n\nContinue?')) {
                actions.reset();
              }
            }}
            className="flex items-center px-4 py-2 bg-slate-800 text-slate-300 hover:bg-slate-700 rounded-lg font-medium transition-colors border border-slate-700"
          >
            <RotateCcw className="w-4 h-4 mr-2" /> Reset Account
          </button>

          <button
            onClick={() => actions.initGame(true)}
            className="flex items-center px-6 py-3 bg-emerald-500 text-white hover:bg-emerald-600 rounded-lg font-bold transition-colors shadow-lg"
          >
            NEXT GAME <ArrowRight className="w-4 h-4 ml-2" />
          </button>
        </div>
      </div>
    </div>
  );
};

const DetailStat = ({ label, value, icon }: any) => (
  <div className="bg-slate-800/30 p-3 rounded-lg border border-slate-700/50 flex flex-col items-center justify-center">
     <div className="flex items-center space-x-1 text-slate-500 text-[10px] uppercase font-bold mb-1">
        {icon} <span>{label}</span>
     </div>
     <div className="text-slate-200 font-mono font-bold text-sm">{value}</div>
  </div>
);
