"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { usePathname } from "next/navigation";

const DIRECTIONS = ["up", "up", "down", "down", "left", "right", "left", "right"] as const;
const KEYS: Record<string, (typeof DIRECTIONS)[number]> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
};

// Mínimo de píxeles para contar como swipe (evita que un toque suelto
// cuente como gesto), y cuánto más marcado tiene que ser un eje sobre
// el otro para no confundir diagonales.
const SWIPE_MIN_PX = 40;
const SWIPE_AXIS_RATIO = 1.4;
const SWIPE_IDLE_MS = 4500;
const ACHIEVEMENT_DISPLAY_MS = 20_000;
const SAVE_DISPLAY_MS = 6_000;
const FILE_GUIDE_DELAY_MS = 8_000;
const FILE_GUIDE_DURATION_MS = 4_000;
const MOBILE_FILE_CLASS = "hidden max-md:block [@media(pointer:coarse)]:block";
const SAVE_UNLOCK_KEY = "djezshadow:konami-save-unlocked";
const ANCHOR_HOLD_MS = 300;
const ANCHOR_DRIFT_PX = 24;

/**
 * En Inicio, dos dedos quietos habilitan las direcciones con un tercer dedo.
 * El teclado conserva la secuencia de flechas y las teclas B/A.
 */
export function KonamiEasterEgg({ locale, soundUrl }: { locale: string; soundUrl?: string | null }) {
  const [achievementAt, setAchievementAt] = useState<Date | null>(null);
  const [savedAt, setSavedAt] = useState<Date | null>(null);
  const [saveStatus, setSaveStatus] = useState<"locked" | "ready" | "saved">("locked");
  const [fileGuideRequestedAt, setFileGuideRequestedAt] = useState<Date | null>(null);
  const [showFileGuide, setShowFileGuide] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [showBA, setShowBA] = useState(false);
  const [locked, setLocked] = useState(false);
  const mobileActions = useRef<{ pressB: () => void; pressA: () => void } | null>(null);
  const preloadedSound = useRef<{ url: string; audio: HTMLAudioElement } | null>(null);
  const saveUnlocked = saveStatus !== "locked";
  const pathname = usePathname();
  const reducedMotion = useReducedMotion();
  const isHome = /^\/(?:es|en)\/?$/.test(pathname);
  const isEn = locale === "en";
  const defaultMessage = isEn ? "Cut. This scene isn’t in the script." : "Corte. Esta escena no estaba en el guion.";

  useEffect(() => {
    if (!soundUrl) return;
    const audio = new Audio();
    audio.preload = "auto";
    audio.volume = 0.6;
    audio.src = soundUrl;
    audio.load();
    preloadedSound.current = { url: soundUrl, audio };
    return () => {
      preloadedSound.current = null;
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
    };
  }, [soundUrl]);

  useEffect(() => {
    if (!achievementAt) return;
    const timer = window.setTimeout(() => setAchievementAt(null), ACHIEVEMENT_DISPLAY_MS);
    return () => window.clearTimeout(timer);
  }, [achievementAt]);

  useEffect(() => {
    if (!savedAt) return;
    const timer = window.setTimeout(() => setSavedAt(null), SAVE_DISPLAY_MS);
    return () => window.clearTimeout(timer);
  }, [savedAt]);

  useEffect(() => {
    if (!fileGuideRequestedAt || saveStatus !== "ready") return;
    const start = window.setTimeout(() => setShowFileGuide(true), FILE_GUIDE_DELAY_MS);
    const end = window.setTimeout(() => setShowFileGuide(false), FILE_GUIDE_DELAY_MS + FILE_GUIDE_DURATION_MS);
    return () => {
      window.clearTimeout(start);
      window.clearTimeout(end);
    };
  }, [fileGuideRequestedAt, saveStatus]);

  useEffect(() => {
    try {
      const status = localStorage.getItem(SAVE_UNLOCK_KEY);
      if (status === "saved") setSaveStatus("saved");
      else if (status === "yes") setSaveStatus("ready");
    } catch {
      // El atajo sigue disponible durante esta visita.
    }
  }, []);

  const saveProject = useCallback(() => {
    setSavedAt(new Date());
    setSaveStatus("saved");
    setShowFileGuide(false);
    setFileGuideRequestedAt(null);
    try { localStorage.setItem(SAVE_UNLOCK_KEY, "saved"); } catch { /* Disponible durante esta visita. */ }
  }, []);

  useEffect(() => {
    if (!saveUnlocked) return;
    function onSaveShortcut(event: KeyboardEvent) {
      if (!event.ctrlKey || event.altKey || event.shiftKey || event.metaKey ||
        event.key.toLowerCase() !== "s" || event.isComposing) return;
      event.preventDefault();
      if (!event.repeat) saveProject();
    }
    window.addEventListener("keydown", onSaveShortcut);
    return () => window.removeEventListener("keydown", onSaveShortcut);
  }, [saveUnlocked, saveProject]);

  useEffect(() => {
    let keyboardProgress = 0;
    let swipeProgress = 0;
    let swipeTimeout: ReturnType<typeof setTimeout>;
    let waitingForButtons = false;
    let tappedB = false;
    let disposed = false;
    let baTimeout: ReturnType<typeof setTimeout>;
    let checking = false;

    async function trigger() {
      if (checking) return;
      checking = true;
      try {
        const res = await fetch("/api/konami-check", { method: "POST" });
        if (!res.ok) return;
        const data = await res.json();
        if (disposed) return;
        setSaveStatus("ready");
        try { localStorage.setItem(SAVE_UNLOCK_KEY, "yes"); } catch { /* Disponible durante esta visita. */ }
        if (data.alreadySeen) return;

        const custom = isEn ? data.messageEn : data.message;
        setMessage((custom || data.message || data.messageEn || "").trim() || null);
        setAchievementAt(new Date());
        setShowFileGuide(false);
        setFileGuideRequestedAt(new Date());

        if (data.soundUrl) {
          try {
            const preload = preloadedSound.current;
            const audio = preload && preload.url === data.soundUrl ? preload.audio : new Audio(data.soundUrl);
            audio.volume = 0.6;
            if (audio.currentTime > 0) audio.currentTime = 0;
            void audio.play().catch(() => {});
          } catch {
            // ignorar
          }
        }
      } catch {
        // silencioso
      } finally {
        checking = false;
      }
    }

    function setScrollLock(active: boolean) {
      document.documentElement.classList.toggle("konami-scroll-lock", active);
      setLocked(active);
    }

    function closeButtons() {
      clearTimeout(baTimeout);
      waitingForButtons = false;
      tappedB = false;
      setShowBA(false);
    }

    function openBAPrompt() {
      releaseAnchors();
      waitingForButtons = true;
      tappedB = false;
      setShowBA(true);
      baTimeout = setTimeout(closeButtons, 8000);
    }

    mobileActions.current = {
      pressB: () => {
        if (!waitingForButtons) return;
        tappedB = true;
        clearTimeout(baTimeout);
        baTimeout = setTimeout(closeButtons, 8000);
      },
      pressA: () => {
        if (!waitingForButtons || !tappedB) return;
        closeButtons();
        void trigger();
      },
    };

    // --- Teclado (desktop) ---
    let waitingA = false;
    function onKeyDown(e: KeyboardEvent) {
      const dir = KEYS[e.key];
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;

      if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;

      if (keyboardProgress < DIRECTIONS.length) {
        if (dir === DIRECTIONS[keyboardProgress]) {
          keyboardProgress += 1;
        } else {
          keyboardProgress = dir === DIRECTIONS[0] ? 1 : 0;
        }
        return;
      }

      if (key === "b") {
        waitingA = true;
      } else if (key === "a" && waitingA) {
        keyboardProgress = 0;
        waitingA = false;
        trigger();
      } else {
        keyboardProgress = 0;
        waitingA = false;
      }
    }

    type TouchPoint = { id: number; x: number; y: number };
    const point = (touch: Touch): TouchPoint => ({ id: touch.identifier, x: touch.clientX, y: touch.clientY });
    let anchors: TouchPoint[] = [];
    let armed = false;
    let holdTimer: ReturnType<typeof setTimeout>;
    let start: TouchPoint | null = null;

    function releaseAnchors() {
      clearTimeout(holdTimer);
      clearTimeout(swipeTimeout);
      anchors = [];
      document.documentElement.classList.remove("konami-touch-hold");
      armed = false;
      start = null;
      swipeProgress = 0;
      setScrollLock(false);
    }

    function anchorsAreStill(touches: TouchList) {
      const active = Array.from(touches);
      return anchors.every((anchor) => {
        const touch = active.find(({ identifier }) => identifier === anchor.id);
        return touch && Math.hypot(touch.clientX - anchor.x, touch.clientY - anchor.y) <= ANCHOR_DRIFT_PX;
      });
    }

    function onTouchStart(e: TouchEvent) {
      if (waitingForButtons) return;
      if (armed && e.touches.length === 3 && anchorsAreStill(e.touches)) {
        const swipe = Array.from(e.changedTouches).find((touch) => anchors.every((anchor) => anchor.id !== touch.identifier));
        if (swipe) {
          start = point(swipe);
          if (e.cancelable) e.preventDefault();
          return;
        }
      }
      if (anchors.length) releaseAnchors();
      if (e.touches.length !== 2) return;
      const target = e.target;
      if (target instanceof Element && target.closest("dialog, [role=dialog], input, textarea, select, [contenteditable=true]")) return;
      anchors = Array.from(e.touches, point);
      document.documentElement.classList.add("konami-touch-hold");
      window.getSelection()?.removeAllRanges();
      holdTimer = setTimeout(() => {
        armed = true;
        setScrollLock(true);
      }, ANCHOR_HOLD_MS);
    }

    function onTouchMove(e: TouchEvent) {
      if (!anchors.length) return;
      if (!anchorsAreStill(e.touches)) {
        releaseAnchors();
        return;
      }
      if (armed && e.cancelable) e.preventDefault();
    }

    function onTouchEnd(e: TouchEvent) {
      if (!anchors.length) return;
      if (!anchorsAreStill(e.touches)) {
        releaseAnchors();
        return;
      }
      const origin = start;
      if (!origin) return;
      const touch = Array.from(e.changedTouches).find(({ identifier }) => identifier === origin.id);
      if (!touch) return;
      start = null;
      const dx = touch.clientX - origin.x;
      const dy = touch.clientY - origin.y;
      const absX = Math.abs(dx);
      const absY = Math.abs(dy);
      const distance = Math.max(absX, absY);
      if (distance < SWIPE_MIN_PX || distance < Math.min(absX, absY) * SWIPE_AXIS_RATIO) return;

      const direction = absX > absY ? dx > 0 ? "right" : "left" : dy > 0 ? "down" : "up";
      if (direction === DIRECTIONS[swipeProgress]) {
        swipeProgress++;
        if (swipeProgress === DIRECTIONS.length) {
          openBAPrompt();
          return;
        }
      } else {
        swipeProgress = direction === DIRECTIONS[0] ? 1 : 0;
      }
      clearTimeout(swipeTimeout);
      if (swipeProgress) swipeTimeout = setTimeout(() => { swipeProgress = 0; }, SWIPE_IDLE_MS);
    }

    function onTouchCancel() {
      releaseAnchors();
    }

    function preventSelectionDuringHold(event: Event) {
      if (anchors.length === 2) event.preventDefault();
    }

    window.addEventListener("keydown", onKeyDown);
    if (isHome) {
      window.addEventListener("touchstart", onTouchStart, { passive: false });
      window.addEventListener("touchmove", onTouchMove, { passive: false });
      window.addEventListener("touchend", onTouchEnd, { passive: true });
      window.addEventListener("touchcancel", onTouchCancel, { passive: true });
      document.addEventListener("selectstart", preventSelectionDuringHold);
      document.addEventListener("contextmenu", preventSelectionDuringHold);
    }

    return () => {
      disposed = true;
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("touchcancel", onTouchCancel);
      document.removeEventListener("selectstart", preventSelectionDuringHold);
      document.removeEventListener("contextmenu", preventSelectionDuringHold);
      clearTimeout(swipeTimeout);
      clearTimeout(holdTimer);
      clearTimeout(baTimeout);
      document.documentElement.classList.remove("konami-scroll-lock", "konami-touch-hold");
      setLocked(false);
      setShowBA(false);
      mobileActions.current = null;
    };
  }, [isEn, isHome]);

  return (
    <>
      {locked && <div aria-hidden="true" className="fixed inset-0 z-[229] touch-none overscroll-none" />}
      <div className="pointer-events-none fixed right-4 top-20 z-[230] flex flex-col items-end gap-3 sm:right-6 sm:top-24">
        <AnimatePresence>
          {achievementAt && (
            <motion.div
              key="achievement"
              initial={{ opacity: 0, x: 80 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 80 }}
              transition={{ type: "spring", stiffness: 300, damping: 26 }}
              className="nav-surface pointer-events-auto flex max-w-[min(calc(100vw-2rem),26rem)] items-start gap-3 rounded-2xl p-3 shadow-lg"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--accent)] text-lg">
                🏆
              </span>
              <div role="status" className="min-w-0 flex-1">
                <p className="font-mono text-[9px] uppercase tracking-widest text-[var(--ink-muted)]">
                  {isEn ? "Achievement unlocked" : "Logro desbloqueado"}
                </p>
                <p className="break-words font-display text-sm">{message || defaultMessage}</p>
              </div>
              <button type="button" onClick={() => setAchievementAt(null)}
                aria-label={isEn ? "Dismiss achievement" : "Cerrar logro"}
                className="grid size-11 shrink-0 place-items-center rounded-full text-xl hover:bg-[var(--glass-border)]">
                <span aria-hidden="true">×</span>
              </button>
            </motion.div>
          )}
          {savedAt && (
            <motion.div key="project-saved" role="status"
              initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
              className="nav-surface max-w-[calc(100vw-2rem)] rounded-2xl px-4 py-3 shadow-lg">
              <p className="font-display text-sm">{isEn ? "Project saved" : "Proyecto guardado"}</p>
              <time dateTime={savedAt.toISOString()} className="font-mono text-xs text-[var(--ink-muted)]">
                {savedAt.toLocaleString(isEn ? "en-US" : "es-AR", { dateStyle: "medium", timeStyle: "medium" })}
              </time>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {saveStatus === "ready" && showFileGuide && !reducedMotion && <motion.div aria-hidden="true"
        initial={{ opacity: 0 }} animate={{ opacity: [0, 0.36, 0.36, 0] }}
        transition={{ duration: FILE_GUIDE_DURATION_MS / 1000, times: [0, 0.12, 0.72, 1] }}
        className={`pointer-events-none fixed inset-0 z-[224] bg-black ${MOBILE_FILE_CLASS}`} />}
      {saveStatus === "ready" && <details
        onToggle={(event) => {
          if (!event.currentTarget.open) return;
          setFileGuideRequestedAt(null);
          setShowFileGuide(false);
        }}
        className={`fixed bottom-[max(1rem,env(safe-area-inset-bottom))] right-[max(1rem,env(safe-area-inset-right))] z-[225] ${MOBILE_FILE_CLASS}`}>
        <summary className={`nav-surface flex min-h-11 min-w-14 cursor-pointer list-none items-center justify-center rounded-xl px-3 font-mono text-xs font-medium tracking-widest [&::-webkit-details-marker]:hidden ${showFileGuide ? "outline-2 outline-offset-4 outline-accent" : ""}`}>
          FILE
        </summary>
        <div className="nav-surface absolute bottom-full right-0 mb-2 rounded-xl p-1.5 shadow-lg">
          <button type="button" onClick={saveProject}
            className="flex min-h-12 min-w-40 items-center justify-between gap-4 rounded-lg px-3 text-left hover:bg-[var(--glass-border)]">
            <span className="text-xs text-[var(--ink-muted)]">Save</span>
            <kbd className="whitespace-nowrap font-mono text-base font-semibold">CTRL + S</kbd>
          </button>
        </div>
      </details>}
      {saveStatus === "ready" && showFileGuide && (
        <div aria-hidden="true" className={`pointer-events-none fixed inset-0 z-[226] ${MOBILE_FILE_CLASS}`}>
          <div className="konami-file-guide absolute -translate-x-1/2 -translate-y-1/2"
            style={{ animationDuration: `${FILE_GUIDE_DURATION_MS}ms` }}>
            <span className="nav-surface flex items-center gap-2 whitespace-nowrap rounded-full px-3 py-2 text-sm">
              {isEn ? "Tap FILE" : "Tocá FILE"} <span className="text-accent">↘</span>
            </span>
          </div>
        </div>
      )}

      {/* Popup B/A — pedido: "en celular debe aparecer un popup con los
          botones B y A cuando hiciste lo de las flechas deslizando". */}
      <AnimatePresence>
        {showBA && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ type: "spring", stiffness: 300, damping: 26 }}
            className="fixed inset-x-0 bottom-24 z-[230] flex justify-center px-4"
          >
            <div className="nav-surface flex items-center gap-4 rounded-2xl px-5 py-4 shadow-lg">
              <p className="font-mono text-[11px] text-[var(--ink-muted)]">
                {isEn ? "Now tap:" : "Ahora tocá:"}
              </p>
              <button
                type="button"
                onClick={() => mobileActions.current?.pressB()}
                data-cursor="magnetic"
                className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--accent)] font-display text-lg text-[var(--bg)] active:scale-90"
              >
                B
              </button>
              <button
                type="button"
                onClick={() => mobileActions.current?.pressA()}
                data-cursor="magnetic"
                className="flex h-11 w-11 items-center justify-center rounded-full bg-[var(--accent)] font-display text-lg text-[var(--bg)] active:scale-90"
              >
                A
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
