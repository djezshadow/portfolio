"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { PortfolioDialog } from "./portfolio-dialog";

const storageKey = "djz-portfolio-accessibility";
const paletteNames = {
  original: ["Original", "Original"],
  protanomaly: ["Protanomalía", "Protanomaly"],
  protanopia: ["Protanopía", "Protanopia"],
  deuteranomaly: ["Deuteranomalía", "Deuteranomaly"],
  deuteranopia: ["Deuteranopía", "Deuteranopia"],
  tritanomaly: ["Tritanomalía", "Tritanomaly"],
  tritanopia: ["Tritanopía", "Tritanopia"],
  achromatopsia: ["Acromatopsia · Escala de grises", "Achromatopsia · Grayscale"],
} as const;
type Palette = keyof typeof paletteNames;
const legacyPalettes: Partial<Record<string, Palette>> = {
  "red-green": "deuteranomaly", "blue-yellow": "tritanomaly", neutral: "achromatopsia",
};
const colorMatrices = {
  protanopia: [1, 0, 0, 0, 0, 0.25, 0.75, 0, 0, 0, 0.46, -0.46, 1, 0, 0],
  deuteranopia: [1, 0, 0, 0, 0, 0.15, 0.85, 0, 0, 0, 0.42, -0.42, 1, 0, 0],
  tritanopia: [0.8, -0.2, 0.4, 0, 0, 0.1, 1.1, -0.2, 0, 0, 0, 0, 1, 0, 0],
};
const identity = [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0];
const filters = Object.entries(colorMatrices).flatMap(([name, values]) => [
  { id: name, matrix: [...values, 0, 0, 0, 1, 0].join(" ") },
  { id: name.replace("anopia", "anomaly"), matrix: [...values.map((value, index) => (value + identity[index]) / 2), 0, 0, 0, 1, 0].join(" ") },
]);
const sizes = [100, 115, 130, 150, 200] as const;
type Preferences = { palette: Palette; strong: boolean; size: typeof sizes[number] };
const defaults: Preferences = { palette: "original", strong: false, size: 100 };
const AccessibilityContext = createContext<{ preferences: Preferences; update: (next: Preferences) => void } | null>(null);

function readPreferences(): Preferences {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) ?? "null") as Partial<Preferences> | null;
    const value = saved?.palette;
    return {
      palette: value && Object.hasOwn(paletteNames, value) ? value : value && Object.hasOwn(legacyPalettes, value) ? legacyPalettes[value] ?? defaults.palette : defaults.palette,
      strong: typeof saved?.strong === "boolean" ? saved.strong : defaults.strong,
      size: saved?.size && sizes.includes(saved.size) ? saved.size : defaults.size,
    };
  } catch {
    return defaults;
  }
}

export function PortfolioAccessibilityProvider({ children }: { children: React.ReactNode }) {
  const [saved, setSaved] = useState<Preferences>();
  const preferences = saved ?? defaults;

  useEffect(() => { setSaved(readPreferences()); }, []);
  useEffect(() => {
    if (!saved) return;
    const root = document.documentElement;
    root.dataset.portfolioPalette = saved.palette;
    root.dataset.portfolioContrast = saved.strong ? "strong" : "normal";
    root.dataset.portfolioText = String(saved.size);
    return () => {
      delete root.dataset.portfolioPalette;
      delete root.dataset.portfolioContrast;
      delete root.dataset.portfolioText;
    };
  }, [saved]);

  function update(next: Preferences) {
    setSaved(next);
    try { localStorage.setItem(storageKey, JSON.stringify(next)); } catch { /* preference still applies */ }
  }

  return <AccessibilityContext.Provider value={{ preferences, update }}>
    <svg aria-hidden="true" focusable="false" className="pointer-events-none absolute size-0" xmlns="http://www.w3.org/2000/svg">
      <defs>
        {filters.map(({ id, matrix }) => <filter key={id} id={`portfolio-${id}`} colorInterpolationFilters="sRGB">
          <feColorMatrix type="matrix" values={matrix} />
        </filter>)}
      </defs>
    </svg>
    {children}
  </AccessibilityContext.Provider>;
}

export function PortfolioAccessibility({ en }: { en: boolean }) {
  const [draft, setDraft] = useState<Preferences | null>(null);
  const context = useContext(AccessibilityContext);
  if (!context) return null;
  const { preferences, update } = context;
  const label = en ? "Accessibility" : "Accesibilidad";
  const field = "mt-1 block w-full max-w-full rounded-lg border border-[var(--glass-border)] bg-[var(--bg)] px-2 py-2";

  return <>
    <button type="button" aria-label={label} title={label} aria-haspopup="dialog" aria-expanded={draft !== null}
      className="nav-surface inline-grid size-11 shrink-0 place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
      onClick={() => setDraft(preferences)}>
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="size-5">
        <circle cx="12" cy="12" r="10" />
        <circle cx="12" cy="7" r="1.25" fill="currentColor" stroke="none" />
        <path d="m7.5 10 4.5 1 4.5-1M12 11v3m0 0-2.5 3.5M12 14l2.5 3.5" />
      </svg>
    </button>
    {draft && <PortfolioDialog title={label} focusHeading className="portfolio-accessibility-dialog" quiet
      closeLabel={en ? "Apply" : "Aplicar"} onClose={() => setDraft(null)} onConfirm={() => {
        update(draft);
        setDraft(null);
      }}>
      <div className="space-y-4 text-left">
        <figure className="space-y-2">
          <figcaption className="font-medium">{en ? "Live preview" : "Vista previa"}</figcaption>
          <div data-portfolio-palette={draft.palette} data-preview-contrast={draft.strong ? "strong" : undefined}
            className="portfolio-accessibility-preview space-y-2 rounded-xl border p-3"
            style={{ fontSize: `${draft.size / preferences.size}rem` }}>
            <div aria-hidden="true" className="grid h-7 grid-cols-6 overflow-hidden rounded-md">
              {["#de3947", "#eca633", "#f5df48", "#36a456", "#307bd8", "#9c57cc"].map((color) =>
                <span key={color} style={{ backgroundColor: color }} />)}
            </div>
            <p>{en ? "Example text" : "Texto de ejemplo"}</p>
          </div>
        </figure>
        <label className="block">{en ? "Color vision filter" : "Filtro para daltonismo"}
          <select className={field} value={draft.palette} onChange={(event) =>
            setDraft({ ...draft, palette: event.target.value as Preferences["palette"] })}>
            {Object.entries(paletteNames).map(([palette, names]) => <option key={palette} value={palette}>{names[en ? 1 : 0]}</option>)}
          </select>
        </label>
        <label className="block">{en ? "Contrast level" : "Nivel de contraste"}
          <select className={field} value={draft.strong ? "strong" : "normal"} onChange={(event) =>
            setDraft({ ...draft, strong: event.target.value === "strong" })}>
            <option value="normal">{en ? "Standard" : "Normal"}</option>
            <option value="strong">{en ? "Enhanced" : "Reforzado"}</option>
          </select>
        </label>
        <label className="block">{en ? "Text size" : "Tamaño del texto"}
          <select className={field} value={draft.size} onChange={(event) =>
            setDraft({ ...draft, size: Number(event.target.value) as Preferences["size"] })}>
            {sizes.map((size) => <option key={size} value={size}>{size}%</option>)}
          </select>
        </label>
        <button type="button" className="min-h-11 underline underline-offset-4" onClick={() => setDraft(defaults)}>
          {en ? "Reset preferences" : "Restablecer ajustes"}
        </button>
      </div>
    </PortfolioDialog>}
  </>;
}
