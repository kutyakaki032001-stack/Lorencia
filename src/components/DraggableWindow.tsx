import React, { useEffect, useRef, useState } from 'react';
import { GripHorizontal, X } from 'lucide-react';

interface DraggableWindowProps {
  title: string;
  subtitle?: string;
  onClose: () => void;
  widthClass?: string;
  initialOffset?: { x: number; y: number };
  headerExtra?: React.ReactNode;
  children: React.ReactNode;
  ariaLabel?: string;
  zIndex?: number;
  onFocus?: () => void;
}

export const DraggableWindow: React.FC<DraggableWindowProps> = ({
  title,
  subtitle,
  onClose,
  widthClass = 'w-[min(94vw,640px)]',
  initialOffset = { x: 0, y: 0 },
  headerExtra,
  children,
  ariaLabel,
  zIndex = 30,
  onFocus,
}) => {
  const [pos, setPos] = useState<{ x: number; y: number }>(() => {
    if (typeof window === 'undefined') return { x: 80, y: 60 };
    return {
      x: Math.max(12, Math.round(window.innerWidth / 2 - 220 + initialOffset.x)),
      y: Math.max(12, Math.round(window.innerHeight / 2 - 220 + initialOffset.y)),
    };
  });

  const panelRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  // Center cleanly on mount based on actual rendered dimensions
  useEffect(() => {
    const el = panelRef.current;
    if (!el || typeof window === 'undefined') return;
    const rect = el.getBoundingClientRect();
    const centeredX = Math.max(
      10,
      Math.min(
        window.innerWidth - rect.width - 10,
        Math.round((window.innerWidth - rect.width) / 2 + initialOffset.x)
      )
    );
    const centeredY = Math.max(
      10,
      Math.min(
        window.innerHeight - rect.height - 10,
        Math.round((window.innerHeight - rect.height) / 2 + initialOffset.y)
      )
    );
    setPos({ x: centeredX, y: centeredY });
  }, [initialOffset.x, initialOffset.y]);

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      if (!draggingRef.current.active) return;
      const dx = e.clientX - draggingRef.current.startX;
      const dy = e.clientY - draggingRef.current.startY;
      const el = panelRef.current;
      const w = el ? el.offsetWidth : 340;
      const h = el ? el.offsetHeight : 300;
      const nextX = Math.max(
        8,
        Math.min(window.innerWidth - w - 8, draggingRef.current.origX + dx)
      );
      const nextY = Math.max(
        8,
        Math.min(window.innerHeight - h - 8, draggingRef.current.origY + dy)
      );
      setPos({ x: nextX, y: nextY });
    };

    const onPointerUp = () => {
      draggingRef.current.active = false;
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, []);

  const handleHeaderPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    onFocus?.();
    if ((e.target as HTMLElement).closest('button')) return;
    draggingRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: pos.x,
      origY: pos.y,
    };
  };

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-modal="false"
      aria-label={ariaLabel ?? title}
      onPointerDown={() => onFocus?.()}
      className={`fixed pointer-events-auto flex flex-col rounded border border-[#c89d54]/70 shadow-2xl overflow-hidden max-h-[86vh] ${widthClass}`}
      style={{
        left: `${pos.x}px`,
        top: `${pos.y}px`,
        zIndex,
        backgroundColor: 'rgba(13, 15, 23, 0.96)',
      }}
    >
      {/* Draggable Window Title Bar */}
      <div
        onPointerDown={handleHeaderPointerDown}
        className="flex items-center justify-between gap-2 px-3 py-2 border-b border-[#c89d54]/35 bg-[#171a26] cursor-move select-none"
      >
        <div className="flex items-center gap-2 min-w-0">
          <GripHorizontal className="w-3.5 h-3.5 text-[#c89d54]/80 shrink-0" />
          <div className="min-w-0">
            <h2 className="font-display text-sm font-bold text-[#f3ead8] truncate leading-tight">
              {title}
            </h2>
            {subtitle && (
              <p className="text-[10px] text-[#b5ada0] truncate">{subtitle}</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {headerExtra}
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${title}`}
            className="p-1 rounded border border-[#a8844a]/45 text-[#ece6d9] hover:border-[#e5ba6a] hover:bg-[#232738] cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Window Body */}
      <div className="flex-1 overflow-y-auto">{children}</div>
    </div>
  );
};
