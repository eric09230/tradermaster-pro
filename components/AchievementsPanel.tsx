import { useState } from 'react';
import { useGameStore } from '../store/gameStore';
import { ACHIEVEMENTS } from '../utils/achievements';
import type { AchievementCategory } from '../types';

interface AchievementsPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AchievementsPanel = ({ isOpen, onClose }: AchievementsPanelProps) => {
  const { achievementState, detailedStats } = useGameStore();
  const [selectedCategory, setSelectedCategory] = useState<AchievementCategory | 'ALL'>('ALL');

  if (!isOpen) return null;

  // Calculate statistics
  const allAchievements = Object.values(ACHIEVEMENTS);
  const unlockedCount = Object.values(achievementState.achievements).filter(a => a.unlocked).length;
  const totalCount = allAchievements.length;
  const completionRate = totalCount > 0 ? (unlockedCount / totalCount) * 100 : 0;

  // Filter achievements by category
  const filteredAchievements = selectedCategory === 'ALL'
    ? allAchievements
    : allAchievements.filter(a => a.category === selectedCategory);

  // Sort: unlocked first, then by category
  const sortedAchievements = [...filteredAchievements].sort((a, b) => {
    const aUnlocked = achievementState.achievements[a.id]?.unlocked || false;
    const bUnlocked = achievementState.achievements[b.id]?.unlocked || false;
    if (aUnlocked !== bUnlocked) return bUnlocked ? 1 : -1;
    return 0;
  });

  // Category stats
  const categoryStats = {
    BASIC: allAchievements.filter(a => a.category === 'BASIC').length,
    ADVANCED: allAchievements.filter(a => a.category === 'ADVANCED').length,
    EXPERT: allAchievements.filter(a => a.category === 'EXPERT').length,
    MASTER: allAchievements.filter(a => a.category === 'MASTER').length
  };

  const categoryUnlocked = {
    BASIC: Object.values(achievementState.achievements).filter(a => {
      const ach = ACHIEVEMENTS[a.achievementId];
      return a.unlocked && ach?.category === 'BASIC';
    }).length,
    ADVANCED: Object.values(achievementState.achievements).filter(a => {
      const ach = ACHIEVEMENTS[a.achievementId];
      return a.unlocked && ach?.category === 'ADVANCED';
    }).length,
    EXPERT: Object.values(achievementState.achievements).filter(a => {
      const ach = ACHIEVEMENTS[a.achievementId];
      return a.unlocked && ach?.category === 'EXPERT';
    }).length,
    MASTER: Object.values(achievementState.achievements).filter(a => {
      const ach = ACHIEVEMENTS[a.achievementId];
      return a.unlocked && ach?.category === 'MASTER';
    }).length
  };

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
      <div className="bg-slate-800 rounded-lg shadow-2xl w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col border border-slate-700">
        {/* Header */}
        <div className="bg-gradient-to-r from-slate-900 to-slate-800 p-6 border-b border-slate-700">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <span className="text-4xl">🏆</span>
              <div>
                <h2 className="text-2xl font-bold text-white">Achievements</h2>
                <p className="text-gray-400 text-sm">
                  {unlockedCount} / {totalCount} unlocked ({completionRate.toFixed(1)}%)
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-white transition-colors text-2xl"
              aria-label="Close"
            >
              ✕
            </button>
          </div>

          {/* Progress Bar */}
          <div className="w-full bg-slate-700 rounded-full h-3 overflow-hidden">
            <div
              className="bg-gradient-to-r from-blue-500 to-purple-500 h-full rounded-full transition-all duration-500"
              style={{ width: `${completionRate}%` }}
            />
          </div>
        </div>

        {/* Category Filters */}
        <div className="p-4 bg-slate-900/50 border-b border-slate-700">
          <div className="flex gap-2 flex-wrap">
            <button
              onClick={() => setSelectedCategory('ALL')}
              className={`px-4 py-2 rounded-lg font-semibold transition-all ${
                selectedCategory === 'ALL'
                  ? 'bg-blue-600 text-white shadow-lg'
                  : 'bg-slate-700 text-gray-300 hover:bg-slate-600'
              }`}
            >
              All ({totalCount})
            </button>
            {(['BASIC', 'ADVANCED', 'EXPERT', 'MASTER'] as AchievementCategory[]).map(category => (
              <button
                key={category}
                onClick={() => setSelectedCategory(category)}
                className={`px-4 py-2 rounded-lg font-semibold transition-all ${
                  selectedCategory === category
                    ? category === 'BASIC' ? 'bg-gray-600 text-white shadow-lg' :
                      category === 'ADVANCED' ? 'bg-blue-600 text-white shadow-lg' :
                      category === 'EXPERT' ? 'bg-purple-600 text-white shadow-lg' :
                      'bg-amber-600 text-white shadow-lg'
                    : 'bg-slate-700 text-gray-300 hover:bg-slate-600'
                }`}
              >
                {category} ({categoryUnlocked[category]}/{categoryStats[category]})
              </button>
            ))}
          </div>
        </div>

        {/* Achievements Grid */}
        <div className="flex-1 overflow-y-auto p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {sortedAchievements.map(achievement => {
              const progress = achievementState.achievements[achievement.id];
              const isUnlocked = progress?.unlocked || false;
              const isHidden = achievement.hidden && !isUnlocked;

              return (
                <div
                  key={achievement.id}
                  className={`
                    rounded-lg border-2 p-4 transition-all
                    ${isUnlocked
                      ? 'bg-gradient-to-br from-slate-700 to-slate-800 border-yellow-500/50 shadow-lg'
                      : 'bg-slate-800/50 border-slate-700 opacity-60'
                    }
                  `}
                >
                  <div className="flex items-start gap-3">
                    <div className={`text-4xl ${!isUnlocked && 'grayscale opacity-50'}`}>
                      {isHidden ? '❓' : achievement.icon}
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className={`font-bold ${isUnlocked ? 'text-white' : 'text-gray-400'}`}>
                          {isHidden ? '???' : achievement.title}
                        </h3>
                        {isUnlocked && (
                          <span className="text-yellow-500">✓</span>
                        )}
                      </div>
                      <p className={`text-sm mb-2 ${isUnlocked ? 'text-gray-300' : 'text-gray-500'}`}>
                        {isHidden ? 'Complete more achievements to unlock this hidden achievement' : achievement.description}
                      </p>
                      <div className="flex items-center gap-2">
                        <span className={`
                          px-2 py-0.5 rounded text-xs font-semibold uppercase
                          ${achievement.category === 'BASIC' ? 'bg-gray-700 text-gray-300' :
                            achievement.category === 'ADVANCED' ? 'bg-blue-700 text-blue-300' :
                            achievement.category === 'EXPERT' ? 'bg-purple-700 text-purple-300' :
                            'bg-amber-700 text-amber-300'}
                        `}>
                          {achievement.category}
                        </span>
                        {achievement.hidden && isUnlocked && (
                          <span className="px-2 py-0.5 rounded text-xs font-semibold uppercase bg-slate-700 text-slate-300">
                            Hidden
                          </span>
                        )}
                        {isUnlocked && progress?.unlockedAt && (
                          <span className="text-xs text-gray-500 ml-auto">
                            {new Date(progress.unlockedAt).toLocaleDateString()}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer Stats */}
        <div className="bg-slate-900 p-4 border-t border-slate-700">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
            <div>
              <div className="text-2xl font-bold text-white">{detailedStats.totalTrades}</div>
              <div className="text-xs text-gray-400">Total Trades</div>
            </div>
            <div>
              <div className="text-2xl font-bold text-white">{detailedStats.winRate.toFixed(1)}%</div>
              <div className="text-xs text-gray-400">Win Rate</div>
            </div>
            <div>
              <div className="text-2xl font-bold text-white">{detailedStats.maxWinStreak}</div>
              <div className="text-xs text-gray-400">Max Win Streak</div>
            </div>
            <div>
              <div className="text-2xl font-bold text-white">{detailedStats.gamesPlayed}</div>
              <div className="text-xs text-gray-400">Games Played</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
