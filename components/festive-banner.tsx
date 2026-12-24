import { festiveStyle, type FestiveDesign } from "@/lib/festive-title";

export function FestiveBanner({ title, preset, design }: { title: string; preset?: string | null; design?: FestiveDesign }) {
  const style = festiveStyle(preset, design);
  return <div className="relative isolate mb-6 overflow-hidden rounded-2xl border border-white/20 px-5 py-9 text-center shadow-lg sm:py-11"
    style={{
      color: style.accent,
      background: `radial-gradient(ellipse at top, #ffffff24, transparent 65%), linear-gradient(115deg, ${style.colors.join(", ")})`,
    }}>
    {["top-2", "bottom-2"].map(edge => <div key={edge} aria-hidden="true"
      className={`pointer-events-none absolute inset-x-3 h-2 opacity-45 ${edge}`}
      style={{ background: "repeating-linear-gradient(90deg, currentColor 0 8px, transparent 8px 24px)" }} />)}
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 opacity-25"
      style={{ backgroundImage: "radial-gradient(currentColor 1px, transparent 1px), radial-gradient(currentColor 1px, transparent 1px)", backgroundSize: "37px 43px, 59px 57px", backgroundPosition: "0 0, 17px 23px" }} />
    <div aria-hidden="true" className="mb-2 flex items-center justify-center gap-4 text-2xl sm:text-3xl">
      <span>{preset === "navidad" ? "⭐" : "✦"}</span>
      <span>{style.decoration}</span>
      <span>{preset === "navidad" ? "🥂" : "✦"}</span>
    </div>
    <p className="whitespace-pre-line break-words font-display text-3xl font-bold leading-tight sm:text-5xl">{title}</p>
  </div>;
}
