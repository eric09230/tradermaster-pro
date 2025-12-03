
import React, { useState, useEffect } from 'react';
import { Play, Pause, SkipForward, Clock, GripVertical } from 'lucide-react';
import { useGameStore } from '../store/gameStore';

export const FloatingPlayback: React.FC = () => {
  const { actions, isPlaying, isGameOver } = useGameStore();
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(500);
  // Calculate initial position: left-bottom, above volume area
  const [position, setPosition] = useState({ x: 0, y: window.innerHeight - 155 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });

  // Auto-play interval
  useEffect(() => {
    let interval: any;
    if (isPlaying && !isGameOver) {
      interval = setInterval(() => {
        actions.nextCandle();
      }, playbackSpeed);
    }
    return () => clearInterval(interval);
  }, [isPlaying, isGameOver, actions, playbackSpeed]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isGameOver) return;
      if (e.code === 'Space') {
        e.preventDefault();
        actions.togglePlay();
      }
      if (e.code === 'ArrowRight') {
        e.preventDefault();
        actions.nextCandle();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [actions, isGameOver]);

  // Dragging handlers
  const handleMouseDown = (e: React.MouseEvent) => {
    setIsDragging(true);
    setDragOffset({
      x: e.clientX - position.x,
      y: e.clientY - position.y
    });
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (isDragging) {
        setPosition({
          x: e.clientX - dragOffset.x,
          y: e.clientY - dragOffset.y
        });
      }
    };

    const handleMouseUp = () => {
      setIsDragging(false);
    };

    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, dragOffset]);

  // Hide when game is over (summary modal is showing)
  if (isGameOver) return null;

  return (
    <div
      className="fixed z-50 bg-slate-900/95 backdrop-blur-sm border border-slate-700 rounded-lg shadow-2xl select-none"
      style={{
        left: `${position.x}px`,
        top: `${position.y}px`,
        cursor: isDragging ? 'grabbing' : 'default'
      }}
    >
      <div className="flex items-center gap-3 p-2">
        {/* Drag Handle */}
        <div
          onMouseDown={handleMouseDown}
          className="cursor-grab active:cursor-grabbing text-slate-500 hover:text-slate-300 transition-colors"
          title="Drag to move"
        >
          <GripVertical className="w-4 h-4" />
        </div>

        {/* Play/Pause Button */}
        <button
          onClick={actions.togglePlay}
          className={`p-2 rounded transition-all ${
            isPlaying
              ? 'bg-amber-500/10 text-amber-500 hover:bg-amber-500/20'
              : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
          }`}
          title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
        >
          {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
        </button>

        {/* Next Candle Button */}
        <button
          onClick={actions.nextCandle}
          disabled={isPlaying}
          className="p-2 rounded bg-slate-700 text-slate-300 hover:bg-slate-600 transition-colors disabled:opacity-30"
          title="Next Candle (→)"
        >
          <SkipForward className="w-4 h-4" />
        </button>

        {/* Speed Control */}
        <div className="flex items-center gap-2 ml-2 pr-2">
          <Clock className="w-3.5 h-3.5 text-slate-500" />
          <div className="flex flex-col">
            <span className="text-[8px] text-slate-400 font-bold uppercase mb-0.5">Speed</span>
            <input
              type="range"
              min="100"
              max="2000"
              step="100"
              value={2100 - playbackSpeed}
              onChange={(e) => setPlaybackSpeed(2100 - parseInt(e.target.value))}
              className="w-32 h-1 bg-slate-700 rounded-lg appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-2.5 [&::-webkit-slider-thumb]:h-2.5 [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-blue-500"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
