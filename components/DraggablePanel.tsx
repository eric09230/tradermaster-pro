import React, { useState, useRef, useEffect } from 'react';
import { GripVertical, ChevronDown, ChevronUp } from 'lucide-react';

interface DraggablePanelProps {
  title: string;
  children: React.ReactNode;
  defaultPosition?: { x: number; y: number };
  defaultCollapsed?: boolean;
}

export const DraggablePanel: React.FC<DraggablePanelProps> = ({
  title,
  children,
  defaultPosition = { x: 16, y: 16 },
  defaultCollapsed = false
}) => {
  const [position, setPosition] = useState(defaultPosition);
  const [isDragging, setIsDragging] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(defaultCollapsed);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const panelRef = useRef<HTMLDivElement>(null);

  const handleMouseDown = (e: React.MouseEvent) => {
    // Calculate offset from mouse position to panel's top-left corner
    // Use current position (not getBoundingClientRect) to avoid jump
    setDragOffset({
      x: e.clientX - position.x,
      y: e.clientY - position.y
    });
    setIsDragging(true);
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isDragging) return;
      setPosition({
        x: e.clientX - dragOffset.x,
        y: e.clientY - dragOffset.y
      });
    };

    const handleMouseUp = () => {
      setIsDragging(false);
    };

    if (isDragging) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, dragOffset]);

  return (
    <div
      ref={panelRef}
      className={`absolute bg-slate-800/90 backdrop-blur rounded border border-slate-700 ${isDragging ? 'cursor-grabbing shadow-2xl' : ''}`}
      style={{
        left: `${position.x}px`,
        top: `${position.y}px`,
        zIndex: isDragging ? 50 : 20
      }}
    >
      {/* Header with drag handle */}
      <div className="flex items-center justify-between px-2 py-1.5 border-b border-slate-700 cursor-grab active:cursor-grabbing">
        <div className="flex items-center space-x-1" onMouseDown={handleMouseDown}>
          <GripVertical className="w-3 h-3 text-slate-500" />
          <span className="text-[10px] text-slate-400 font-bold uppercase select-none">{title}</span>
        </div>
        <button
          onClick={() => setIsCollapsed(!isCollapsed)}
          className="p-0.5 hover:bg-slate-700 rounded transition-colors"
        >
          {isCollapsed ? (
            <ChevronDown className="w-3 h-3 text-slate-400" />
          ) : (
            <ChevronUp className="w-3 h-3 text-slate-400" />
          )}
        </button>
      </div>

      {/* Content */}
      {!isCollapsed && (
        <div className="p-2">
          {children}
        </div>
      )}
    </div>
  );
};
