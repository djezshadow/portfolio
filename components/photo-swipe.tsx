"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";

export function useTouchPhotoSwipe() {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    const media = matchMedia("(pointer: coarse)");
    const update = () => setEnabled(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  return enabled;
}

export function PhotoSwipe({ ids, index, onIndex, render }: {
  ids: string[];
  index: number;
  onIndex: (index: number) => void;
  render: (index: number, active: boolean) => React.ReactNode;
}) {
  const rail = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const activeTarget = useRef<number | null>(null);
  const initialized = useRef(false);
  const currentIndex = useRef(index);

  useLayoutEffect(() => {
    const element = rail.current;
    if (!element) return;
    currentIndex.current = index;
    const left = index * element.clientWidth;
    if (Math.abs(element.scrollLeft - left) > 1) {
      activeTarget.current = index;
      const smooth = initialized.current && !matchMedia("(prefers-reduced-motion: reduce)").matches;
      element.scrollTo({ left, behavior: smooth ? "smooth" : "instant" });
    } else {
      activeTarget.current = null;
    }
    initialized.current = true;
  }, [index]);

  useEffect(() => {
    const element = rail.current;
    if (!element) return;
    let width = element.clientWidth;
    const observer = new ResizeObserver(() => {
      if (width === element.clientWidth) return;
      width = element.clientWidth;
      element.scrollTo({ left: currentIndex.current * width, behavior: "instant" });
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
      clearTimeout(timer.current);
    };
  }, []);

  return <div ref={rail} onPointerDown={() => { activeTarget.current = null; }}
    onScroll={() => {
      clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        const element = rail.current;
        if (!element?.clientWidth || !ids.length) return;
        const settled = Math.max(0, Math.min(ids.length - 1, Math.round(element.scrollLeft / element.clientWidth)));
        if (activeTarget.current !== null && settled !== activeTarget.current) return;
        activeTarget.current = null;
        if (settled !== index) onIndex(settled);
      }, 100);
    }}
    className="absolute inset-0 flex snap-x snap-mandatory overflow-x-auto overflow-y-hidden overscroll-x-contain overscroll-y-none [touch-action:pan-x_pinch-zoom] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
    {ids.map((id, position) => <div key={id} inert={position !== index}
      className="relative h-full w-full shrink-0 snap-start [scroll-snap-stop:always]">
      {Math.abs(position - index) <= 1 && render(position, position === index)}
    </div>)}
  </div>;
}
