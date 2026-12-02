"use client";

import { useRef } from "react";

export function ViewerSwipeHandle({ onClose, className = "" }: {
  onClose: () => void; className?: string;
}) {
  const start = useRef<{ id: number; x: number; y: number } | null>(null);

  return <div aria-hidden="true"
    className={`hidden h-6 w-full shrink-0 touch-none select-none items-center justify-center text-current [@media(any-pointer:coarse)]:flex ${className}`}
    onPointerDown={(event) => {
      if (!event.isPrimary || (event.pointerType !== "touch" && event.pointerType !== "pen")) return;
      start.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
      event.currentTarget.setPointerCapture(event.pointerId);
    }}
    onPointerUp={(event) => {
      const point = start.current;
      if (!point || point.id !== event.pointerId) return;
      start.current = null;
      const dx = event.clientX - point.x;
      const dy = event.clientY - point.y;
      if (dy >= 64 && dy > Math.abs(dx) * 1.3) onClose();
    }}
    onLostPointerCapture={() => { start.current = null; }}
    onPointerCancel={() => { start.current = null; }}>
    <span className="h-1 w-10 rounded-full bg-current opacity-45" />
  </div>;
}
