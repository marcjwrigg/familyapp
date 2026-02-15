"use client";

import { useRef, useState, useCallback } from "react";
import { Trash2 } from "lucide-react";

interface SwipeToDeleteProps {
  onDelete: () => void;
  children: React.ReactNode;
}

const DELETE_THRESHOLD = 80;

export function SwipeToDelete({ onDelete, children }: SwipeToDeleteProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const startX = useRef(0);
  const currentX = useRef(0);
  const [offset, setOffset] = useState(0);
  const [swiping, setSwiping] = useState(false);

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    startX.current = e.touches[0].clientX;
    currentX.current = 0;
    setSwiping(true);
  }, []);

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    if (!swiping) return;
    const diff = startX.current - e.touches[0].clientX;
    // Only allow swiping left (positive diff)
    const clamped = Math.max(0, Math.min(diff, 120));
    currentX.current = clamped;
    setOffset(clamped);
  }, [swiping]);

  const handleTouchEnd = useCallback(() => {
    setSwiping(false);
    if (currentX.current >= DELETE_THRESHOLD) {
      // Animate off-screen then delete
      setOffset(400);
      setTimeout(() => {
        onDelete();
      }, 200);
    } else {
      setOffset(0);
    }
  }, [onDelete]);

  return (
    <div ref={containerRef} className="relative overflow-hidden">
      {/* Red delete background */}
      <div className="absolute inset-0 flex items-center justify-end bg-destructive px-6">
        <Trash2 className="h-5 w-5 text-destructive-foreground" />
      </div>

      {/* Swipeable foreground */}
      <div
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        className="relative bg-background"
        style={{
          transform: `translateX(-${offset}px)`,
          transition: swiping ? "none" : "transform 200ms ease-out",
        }}
      >
        {children}
      </div>
    </div>
  );
}
