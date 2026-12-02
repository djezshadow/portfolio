"use client";

import { useEffect, useRef } from "react";

type Start = { id: number; x: number; y: number };

function isCloseSwipe(start: Start, x: number, y: number) {
  const inward = start.x - x;
  return inward >= 56 && Math.abs(y - start.y) <= inward;
}

export function ViewerSwipeHandle({ onClose }: {
  onClose: () => void;
}) {
  const handle = useRef<HTMLDivElement>(null);
  const penStart = useRef<Start | null>(null);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; }, [onClose]);

  useEffect(() => {
    const element = handle.current;
    if (!element) return;
    let start: Start | null = null;
    function begin(event: TouchEvent) {
      const touch = event.touches.length === 1 ? event.touches[0] : undefined;
      start = touch ? { id: touch.identifier, x: touch.clientX, y: touch.clientY } : null;
    }
    function move(event: TouchEvent) {
      // Limit native scroll suppression to a touch that began on the handle.
      if (event.touches.length !== 1) start = null;
      if (start && event.cancelable) event.preventDefault();
    }
    function end(event: TouchEvent) {
      if (!start) return;
      const point = start;
      const touch = Array.from(event.changedTouches).find(({ identifier }) => identifier === point.id);
      if (!touch) return;
      start = null;
      if (isCloseSwipe(point, touch.clientX, touch.clientY)) close.current();
    }
    function cancel() { start = null; }
    element.addEventListener("touchstart", begin, { passive: true });
    element.addEventListener("touchmove", move, { passive: false });
    element.addEventListener("touchend", end);
    element.addEventListener("touchcancel", cancel);
    return () => {
      element.removeEventListener("touchstart", begin);
      element.removeEventListener("touchmove", move);
      element.removeEventListener("touchend", end);
      element.removeEventListener("touchcancel", cancel);
    };
  }, []);

  return <div ref={handle} aria-hidden="true"
    className="absolute right-5 top-[calc(50%-4.5rem)] z-30 hidden h-14 w-11 touch-none select-none flex-col items-center justify-center gap-1 rounded-full bg-black/60 text-white [@media(any-pointer:coarse)]:flex"
    onPointerDown={(event) => {
      if (!event.isPrimary || event.pointerType !== "pen") return;
      penStart.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
      event.currentTarget.setPointerCapture(event.pointerId);
    }}
    onPointerUp={(event) => {
      const point = penStart.current;
      if (!point || point.id !== event.pointerId) return;
      penStart.current = null;
      if (isCloseSwipe(point, event.clientX, event.clientY)) onClose();
    }}
    onLostPointerCapture={() => { penStart.current = null; }}
    onPointerCancel={() => { penStart.current = null; }}>
    <span className="text-base leading-none">←</span>
    <span className="h-1 w-4 rounded-full bg-current opacity-45" />
  </div>;
}
