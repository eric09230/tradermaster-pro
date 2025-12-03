import { useEffect, useState } from 'react';
import { useGameStore } from '../store/gameStore';
import { ACHIEVEMENTS } from '../utils/achievements';

interface ToastItem {
  id: string;
  achievement: typeof ACHIEVEMENTS[keyof typeof ACHIEVEMENTS];
  timestamp: number;
}

export const AchievementToast = () => {
  const { achievementState, actions } = useGameStore();
  const [displayQueue, setDisplayQueue] = useState<ToastItem[]>([]);
  const [currentToast, setCurrentToast] = useState<ToastItem | null>(null);

  // Monitor newly unlocked achievements and add to queue
  useEffect(() => {
    if (achievementState.newlyUnlocked.length > 0) {
      const newToasts: ToastItem[] = achievementState.newlyUnlocked
        .filter(id => !displayQueue.find(t => t.id === id) && (!currentToast || currentToast.id !== id))
        .map(id => ({
          id,
          achievement: ACHIEVEMENTS[id],
          timestamp: Date.now()
        }));

      if (newToasts.length > 0) {
        setDisplayQueue(prev => [...prev, ...newToasts]);
      }
    }
  }, [achievementState.newlyUnlocked]);

  // Display toasts one by one
  useEffect(() => {
    if (!currentToast && displayQueue.length > 0) {
      const [next, ...rest] = displayQueue;
      setCurrentToast(next);
      setDisplayQueue(rest);

      // Auto-dismiss after 5 seconds
      const timer = setTimeout(() => {
        actions.dismissAchievementToast(next.id);
        setCurrentToast(null);
      }, 5000);

      return () => clearTimeout(timer);
    }
  }, [currentToast, displayQueue, actions]);

  const handleDismiss = () => {
    if (currentToast) {
      actions.dismissAchievementToast(currentToast.id);
      setCurrentToast(null);
    }
  };

  if (!currentToast) return null;

  const { achievement } = currentToast;

  // Category color mapping
  const categoryColors = {
    BASIC: 'from-gray-600 to-gray-800',
    ADVANCED: 'from-blue-600 to-blue-800',
    EXPERT: 'from-purple-600 to-purple-800',
    MASTER: 'from-amber-600 to-amber-800'
  };

  const bgGradient = categoryColors[achievement.category];

  return (
    <div className="fixed top-20 right-4 z-50 animate-slideInRight">
      <div
        className={`bg-gradient-to-br ${bgGradient} rounded-lg shadow-2xl p-4 w-80 border-2 border-yellow-400`}
        style={{ animation: 'slideInRight 0.5s ease-out' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <span className="text-2xl">🏆</span>
            <span className="text-yellow-300 font-bold text-sm uppercase tracking-wider">
              Achievement Unlocked!
            </span>
          </div>
          <button
            onClick={handleDismiss}
            className="text-gray-300 hover:text-white transition-colors"
            aria-label="Dismiss"
          >
            ✕
          </button>
        </div>

        {/* Achievement Info */}
        <div className="flex items-start gap-3">
          <div className="text-4xl">{achievement.icon}</div>
          <div className="flex-1">
            <h3 className="text-white font-bold text-lg mb-1">
              {achievement.title}
            </h3>
            <p className="text-gray-200 text-sm mb-2">
              {achievement.description}
            </p>
            <div className="flex items-center gap-2">
              <span className={`
                px-2 py-0.5 rounded text-xs font-semibold uppercase
                ${achievement.category === 'BASIC' ? 'bg-gray-700 text-gray-200' :
                  achievement.category === 'ADVANCED' ? 'bg-blue-700 text-blue-200' :
                  achievement.category === 'EXPERT' ? 'bg-purple-700 text-purple-200' :
                  'bg-amber-700 text-amber-200'}
              `}>
                {achievement.category}
              </span>
              {achievement.hidden && (
                <span className="px-2 py-0.5 rounded text-xs font-semibold uppercase bg-slate-700 text-slate-300">
                  Hidden
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Progress bar animation */}
        <div className="mt-3 h-1 bg-gray-700 rounded-full overflow-hidden">
          <div
            className="h-full bg-yellow-400"
            style={{
              animation: 'progressBar 5s linear',
              width: '100%'
            }}
          />
        </div>
      </div>

      <style>{`
        @keyframes slideInRight {
          from {
            transform: translateX(400px);
            opacity: 0;
          }
          to {
            transform: translateX(0);
            opacity: 1;
          }
        }

        @keyframes progressBar {
          from { width: 100%; }
          to { width: 0%; }
        }

        .animate-slideInRight {
          animation: slideInRight 0.5s ease-out;
        }
      `}</style>
    </div>
  );
};
