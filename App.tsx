
import React, { useEffect } from 'react';
import { Header } from './components/Header';
import { TradingChart } from './components/TradingChart';
import { RightPanel } from './components/RightPanel';
import { SummaryModal } from './components/SummaryModal';
import { FloatingPlayback } from './components/FloatingPlayback';
import { AchievementToast } from './components/AchievementToast';
import { useGameStore } from './store/gameStore';

const App: React.FC = () => {
  const initGame = useGameStore((state) => state.actions.initGame);
  const isInitializing = useGameStore((state) => state.isInitializing);
  const isFullscreen = useGameStore((state) => state.isFullscreen);

  useEffect(() => {
    // initGame is now async
    initGame().catch((error) => {
      console.error('Failed to initialize game:', error);
    });
  }, []);

  // Debug: Log fullscreen state changes in App.tsx
  useEffect(() => {
    console.log('📱 App.tsx: isFullscreen changed:', isFullscreen);
    console.log('📱 App.tsx: Should render Header?', !isFullscreen);
    console.log('📱 App.tsx: Should render RightPanel?', !isFullscreen);

    // Force layout recalculation after a short delay
    setTimeout(() => {
      const main = document.querySelector('main');
      const chartContainer = document.querySelector('main > div:first-child');
      const rightPanel = document.querySelector('main > div:last-child');

      console.log('📐 Layout debug - Main width:', main?.clientWidth);
      console.log('📐 Layout debug - Chart width:', chartContainer?.clientWidth);
      console.log('📐 Layout debug - Chart classes:', chartContainer?.className);
      console.log('📐 Layout debug - RightPanel width:', rightPanel?.clientWidth);
      console.log('📐 Layout debug - RightPanel exists?', !!rightPanel);
      console.log('📐 Layout debug - RightPanel display:', rightPanel ? window.getComputedStyle(rightPanel).display : 'N/A');
    }, 150);
  }, [isFullscreen]);

  // Show loading screen during initial data load
  if (isInitializing) {
    return (
      <div className="flex items-center justify-center h-screen w-full bg-slate-950">
        <div className="text-center">
          <div className="text-4xl mb-4">📦</div>
          <div className="text-xl text-slate-200 mb-2">Loading Stock Data...</div>
          <div className="text-sm text-slate-400">Preparing your first stocks</div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen w-full bg-slate-950 text-slate-200 overflow-hidden">
      {/* Top Navigation / Stats - Hidden in fullscreen */}
      {!isFullscreen && <Header />}

      {/* Main Content Area - Left/Right Split */}
      <main className="flex-1 flex min-h-0 overflow-hidden">

        {/* Left: Chart Section (75% or 100% in fullscreen) */}
        <div className={isFullscreen ? 'w-full h-full' : 'flex-1 relative border-r border-slate-800 min-w-0'}>
          <TradingChart />
        </div>

        {/* Right: Control Panel (25%) - Hidden in fullscreen */}
        {!isFullscreen && <RightPanel />}
      </main>

      {/* Modals */}
      <SummaryModal />

      {/* Floating Playback Controls */}
      <FloatingPlayback />

      {/* Achievement Toast Notifications */}
      <AchievementToast />
    </div>
  );
};

export default App;
