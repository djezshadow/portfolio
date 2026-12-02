"use client";

import { useEffect, useRef } from "react";

type Start = { id: number; x: number; y: number; center: boolean };

function isCloseSwipe(inward: number, down: number) {
  return inward >= 54 && down >= 38 && down <= inward * 2.2 && inward <= down * 2.8;
}

export function ViewerSwipeHandle({ onClose, aboveNextArrow, onHorizontal }: {
  onClose: () => void;
  aboveNextArrow?: boolean;
  onHorizontal?: (direction: -1 | 1) => void;
}) {
  const handle = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  const navigate = useRef(onHorizontal);
  useEffect(() => { close.current = onClose; }, [onClose]);
  useEffect(() => { navigate.current = onHorizontal; }, [onHorizontal]);

  useEffect(() => {
    const element = handle.current;
    const viewer = element?.closest<HTMLElement>("dialog, [role=dialog]");
    if (!element || !viewer) return;

    let start: Start | null = null;
    let axis: "horizontal" | "diagonal" | "vertical" | null = null;
    let horizontalOffset = 0;
    let drag: { inward: number; down: number } | null = null;
    let transition: Animation | null = null;
    let closing = false;
    const styles = viewer.style;
    const originalTranslate = styles.translate;
    const originalScale = styles.scale;

    function reset() {
      styles.translate = originalTranslate;
      styles.scale = originalScale;
    }

    function begin(id: number, x: number, y: number, center = false) {
      if (closing) return;
      transition?.cancel();
      transition = null;
      reset();
      drag = null;
      axis = null;
      horizontalOffset = 0;
      start = { id, x, y, center };
    }

    function move(id: number, x: number, y: number) {
      if (!start || start.id !== id) return;
      horizontalOffset = start.x - x;
      const verticalOffset = y - start.y;
      const inward = Math.max(0, horizontalOffset);
      const down = Math.max(0, verticalOffset);
      if (!axis) {
        const horizontal = Math.abs(horizontalOffset);
        const vertical = Math.abs(verticalOffset);
        if (Math.max(horizontal, vertical) < 16) return;
        if (start.center) axis = down > horizontal * 2 ? "vertical" : "horizontal";
        else if (horizontal > vertical * 2.8) axis = "horizontal";
        else if (inward >= 8 && down >= 8 && down <= inward * 2.2) axis = "diagonal";
        else if (vertical > horizontal * 2.2) axis = "vertical";
      }
      if (start.center ? axis !== "vertical" : axis !== "diagonal") return;
      drag = { inward: start.center ? 0 : inward, down };
      styles.translate = `${-drag.inward}px ${down}px`;
      styles.scale = String(1 - Math.min(0.25, Math.hypot(drag.inward, down) / 620));
    }

    function finish(commit: boolean) {
      const center = start?.center;
      start = null;
      if (commit && !center && axis === "horizontal" && Math.abs(horizontalOffset) >= 54) {
        navigate.current?.(horizontalOffset > 0 ? 1 : -1);
      }
      axis = null;
      if (!drag || !viewer) return;
      const { inward, down } = drag;
      drag = null;
      closing = commit && (center ? down >= 64 && down > Math.abs(horizontalOffset) * 2 : isCloseSwipe(inward, down));
      if (matchMedia("(prefers-reduced-motion: reduce)").matches || typeof viewer.animate !== "function") {
        settle();
        return;
      }
      transition = viewer.animate([
        { translate: styles.translate, scale: styles.scale },
        closing ? { translate: `${center ? 0 : -inward - 36}px ${down + viewer.clientHeight * 0.55}px`, scale: "0.7", opacity: 0 }
          : { translate: originalTranslate || "none", scale: originalScale || "none" },
      ], { duration: closing ? 180 : 200, easing: "ease-out", fill: "forwards" });
      transition.onfinish = settle;
    }

    function settle() {
      const shouldClose = closing;
      resetClosedDialog();
      if (shouldClose) close.current();
    }

    function touchStart(event: TouchEvent) {
      if (event.touches.length !== 1) return finish(false);
      const touch = event.touches[0];
      const center = event.target !== element;
      if (center) {
        if (!(event.target instanceof Element) || event.target.closest("a, input, select, textarea, video, [contenteditable]")) return;
        const button = event.target.closest("button");
        if (button && !button.matches('[aria-label^="Reproducir "]') && !button.querySelector("img")) return;
        const bounds = viewer?.getBoundingClientRect();
        if (!bounds) return;
        const x = (touch.clientX - bounds.left) / bounds.width;
        const y = (touch.clientY - bounds.top) / bounds.height;
        if (x < 0.23 || x > 0.77 || y < 0.28 || y > 0.72) return;
      }
      begin(touch.identifier, touch.clientX, touch.clientY, center);
    }
    function touchMove(event: TouchEvent) {
      if (!start) return;
      if (event.touches.length !== 1) return finish(false);
      const touch = event.touches[0];
      move(touch.identifier, touch.clientX, touch.clientY);
      const downward = touch.clientY - start.y > Math.abs(touch.clientX - start.x) * 2;
      if (event.cancelable && (!start.center || axis === "vertical" || (!axis && downward))) event.preventDefault();
    }
    function touchEnd(event: TouchEvent) {
      const touch = Array.from(event.changedTouches).find(({ identifier }) => identifier === start?.id);
      if (!touch) return;
      move(touch.identifier, touch.clientX, touch.clientY);
      finish(true);
    }
    function cancel() { finish(false); }
    function resetClosedDialog() {
      transition?.cancel();
      transition = null;
      start = null;
      drag = null;
      closing = false;
      reset();
    }
    function penStart(event: PointerEvent) {
      if (!event.isPrimary || event.pointerType !== "pen") return;
      begin(event.pointerId, event.clientX, event.clientY);
      element?.setPointerCapture(event.pointerId);
    }
    function penMove(event: PointerEvent) {
      if (event.pointerType === "pen") move(event.pointerId, event.clientX, event.clientY);
    }
    function penEnd(event: PointerEvent) {
      if (event.pointerType !== "pen" || start?.id !== event.pointerId) return;
      penMove(event);
      finish(true);
    }
    function penCancel(event: PointerEvent) {
      if (event.pointerType === "pen" && start?.id === event.pointerId) cancel();
    }

    viewer.addEventListener("touchstart", touchStart, { passive: true });
    viewer.addEventListener("touchmove", touchMove, { capture: true, passive: false });
    viewer.addEventListener("touchend", touchEnd);
    viewer.addEventListener("touchcancel", cancel);
    element.addEventListener("pointerdown", penStart);
    element.addEventListener("pointermove", penMove);
    element.addEventListener("pointerup", penEnd);
    element.addEventListener("pointercancel", penCancel);
    element.addEventListener("lostpointercapture", penCancel);
    viewer.addEventListener("close", resetClosedDialog);
    return () => {
      viewer.removeEventListener("touchstart", touchStart);
      viewer.removeEventListener("touchmove", touchMove, true);
      viewer.removeEventListener("touchend", touchEnd);
      viewer.removeEventListener("touchcancel", cancel);
      element.removeEventListener("pointerdown", penStart);
      element.removeEventListener("pointermove", penMove);
      element.removeEventListener("pointerup", penEnd);
      element.removeEventListener("pointercancel", penCancel);
      element.removeEventListener("lostpointercapture", penCancel);
      viewer.removeEventListener("close", resetClosedDialog);
      resetClosedDialog();
    };
  }, []);

  return <div ref={handle} aria-hidden="true" data-viewer-swipe
    className={`absolute z-30 hidden h-14 w-11 touch-none select-none [@media(any-pointer:coarse)]:block ${aboveNextArrow
      ? "right-2 bottom-[calc(50%+1.25rem)] sm:right-4"
      : "right-5 top-[calc(50%-4.5rem)]"}`} />;
}
