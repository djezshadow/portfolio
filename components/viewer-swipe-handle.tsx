"use client";

import { useEffect, useRef } from "react";

type Start = { id: number; x: number; y: number };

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

    function begin(id: number, x: number, y: number) {
      if (closing) return;
      transition?.cancel();
      transition = null;
      reset();
      drag = null;
      axis = null;
      horizontalOffset = 0;
      start = { id, x, y };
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
        if (horizontal > vertical * 2.8) axis = "horizontal";
        else if (inward >= 8 && down >= 8 && down <= inward * 2.2) axis = "diagonal";
        else if (vertical > horizontal * 2.2) axis = "vertical";
      }
      if (axis !== "diagonal") return;
      drag = { inward, down };
      styles.translate = `${-inward}px ${down}px`;
      styles.scale = String(1 - Math.min(0.25, Math.hypot(inward, down) / 620));
    }

    function finish(commit: boolean) {
      start = null;
      if (commit && axis === "horizontal" && Math.abs(horizontalOffset) >= 54) {
        navigate.current?.(horizontalOffset > 0 ? 1 : -1);
      }
      axis = null;
      if (!drag || !viewer) return;
      const { inward, down } = drag;
      drag = null;
      closing = commit && isCloseSwipe(inward, down);
      if (matchMedia("(prefers-reduced-motion: reduce)").matches || typeof viewer.animate !== "function") {
        reset();
        if (closing) close.current();
        return;
      }
      transition = viewer.animate([
        { translate: styles.translate, scale: styles.scale },
        closing ? { translate: `${-inward - 36}px ${down + viewer.clientHeight * 0.55}px`, scale: "0.7", opacity: 0 }
          : { translate: originalTranslate || "none", scale: originalScale || "none" },
      ], { duration: closing ? 180 : 200, easing: "ease-out", fill: "forwards" });
      transition.onfinish = () => {
        if (closing) close.current();
        else {
          reset();
          transition?.cancel();
          transition = null;
        }
      };
    }

    function touchStart(event: TouchEvent) {
      if (event.touches.length !== 1) return finish(false);
      const touch = event.touches[0];
      begin(touch.identifier, touch.clientX, touch.clientY);
    }
    function touchMove(event: TouchEvent) {
      if (!start) return;
      if (event.touches.length !== 1) return finish(false);
      if (event.cancelable) event.preventDefault();
      const touch = event.touches[0];
      move(touch.identifier, touch.clientX, touch.clientY);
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

    element.addEventListener("touchstart", touchStart, { passive: true });
    element.addEventListener("touchmove", touchMove, { passive: false });
    element.addEventListener("touchend", touchEnd);
    element.addEventListener("touchcancel", cancel);
    element.addEventListener("pointerdown", penStart);
    element.addEventListener("pointermove", penMove);
    element.addEventListener("pointerup", penEnd);
    element.addEventListener("pointercancel", penCancel);
    element.addEventListener("lostpointercapture", penCancel);
    viewer.addEventListener("close", resetClosedDialog);
    return () => {
      element.removeEventListener("touchstart", touchStart);
      element.removeEventListener("touchmove", touchMove);
      element.removeEventListener("touchend", touchEnd);
      element.removeEventListener("touchcancel", cancel);
      element.removeEventListener("pointerdown", penStart);
      element.removeEventListener("pointermove", penMove);
      element.removeEventListener("pointerup", penEnd);
      element.removeEventListener("pointercancel", penCancel);
      element.removeEventListener("lostpointercapture", penCancel);
      viewer.removeEventListener("close", resetClosedDialog);
      resetClosedDialog();
    };
  }, []);

  return <div ref={handle} aria-hidden="true"
    className={`absolute z-30 hidden h-14 w-11 touch-none select-none [@media(any-pointer:coarse)]:block ${aboveNextArrow
      ? "right-2 bottom-[calc(50%+1.25rem)] sm:right-4"
      : "right-5 top-[calc(50%-4.5rem)]"}`} />;
}
