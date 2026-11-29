"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useHorizontalRail } from "@/lib/use-horizontal-rail";

export function SelectedWorkRail({ children, en }: { children: ReactNode; en: boolean }) {
  const track = useRef<HTMLDivElement>(null);
  const id = useId();
  const gesture = useHorizontalRail({ mouse: true });
  const [edges, setEdges] = useState({ start: true, end: false });

  useEffect(() => {
    const rail = track.current;
    if (!rail) return;
    function update() {
      if (!rail) return;
      const start = rail.scrollLeft <= 2;
      const end = rail.scrollWidth - rail.clientWidth - rail.scrollLeft <= 2;
      setEdges((previous) => previous.start === start && previous.end === end ? previous : { start, end });
    }
    const observer = new ResizeObserver(update);
    observer.observe(rail);
    rail.addEventListener("scroll", update, { passive: true });
    update();
    return () => {
      observer.disconnect();
      rail.removeEventListener("scroll", update);
    };
  }, [children]);

  function move(direction: number) {
    const rail = track.current;
    if (!rail) return;
    const start = rail.getBoundingClientRect().left;
    const offsets = Array.from(rail.children, (item) => item.getBoundingClientRect().left - start);
    const next = direction > 0 ? offsets.find((left) => left > 8) : offsets.findLast((left) => left < -8);
    rail.scrollBy({
      left: next ?? direction * rail.clientWidth,
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  }

  return <>
    <div className="mb-3 flex justify-end gap-2">
      {[-1, 1].map((direction) => (
        <button key={direction} type="button" aria-controls={id}
          disabled={direction < 0 ? edges.start : edges.end}
          aria-label={direction < 0 ? (en ? "Previous work" : "Trabajo anterior") : (en ? "Next work" : "Trabajo siguiente")}
          onClick={() => move(direction)}
          className="grid size-11 place-items-center rounded-full border border-[var(--glass-border)] text-lg enabled:hover:text-accent disabled:opacity-35">
          <span aria-hidden="true">{direction < 0 ? "←" : "→"}</span>
        </button>
      ))}
    </div>
    <div id={id} ref={track} {...gesture}
      className="horizontal-rail flex min-w-0 max-w-full snap-x snap-mandatory gap-3 overflow-x-auto overscroll-x-contain pb-2">
      {children}
    </div>
  </>;
}
