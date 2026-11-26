import React, { useEffect, useRef, useState } from 'react';
import { itemPreviewService } from '../game/itemPreview';

interface ItemGridIconProps {
  itemId: string;
  alt: string;
  isHovered?: boolean;
  isDragging?: boolean;
  className?: string;
}

export const ItemGridIcon: React.FC<ItemGridIconProps> = ({
  itemId,
  alt,
  isHovered = false,
  isDragging = false,
  className = 'w-full h-full',
}) => {
  const [thumb, setThumb] = useState<string | null>(() =>
    itemPreviewService.getStaticThumbnail(itemId)
  );
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const angleRef = useRef(0.45);
  const activeRotate = isHovered || isDragging;

  useEffect(() => {
    setThumb(itemPreviewService.getStaticThumbnail(itemId));
  }, [itemId]);

  useEffect(() => {
    if (!activeRotate) return;
    let raf = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      angleRef.current += dt * 1.8;
      if (canvasRef.current) {
        itemPreviewService.renderRotatingToCanvas(
          itemId,
          angleRef.current,
          canvasRef.current
        );
      }
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [activeRotate, itemId]);

  return (
    <div className={`relative flex items-center justify-center ${className}`}>
      {activeRotate ? (
        <canvas
          ref={canvasRef}
          width={96}
          height={96}
          aria-label={alt}
          className="w-full h-full object-contain pointer-events-none"
        />
      ) : thumb ? (
        <img
          src={thumb}
          alt={alt}
          draggable={false}
          className="w-full h-full object-contain pointer-events-none select-none"
        />
      ) : (
        <div className="w-4 h-4 rounded-sm bg-[#c89d54]/40" />
      )}
    </div>
  );
};
