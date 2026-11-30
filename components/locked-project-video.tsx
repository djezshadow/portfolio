export function LockedProjectVideo({ en, inViewer = false, kind = "video" }: {
  en: boolean; inViewer?: boolean; kind?: "video" | "photo" | "album";
}) {
  return (
    <div className={`relative isolate grid min-h-36 w-full place-items-center overflow-hidden rounded-2xl bg-neutral-950 px-4 py-7 text-center text-white ${inViewer ? "h-full" : ""}`}>
      <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_28%_30%,var(--accent),transparent_55%)] opacity-30 blur-2xl" />
      <div>
        <span aria-hidden="true" className="block text-2xl">🔒</span>
        <p className="mt-2 font-display text-xl">{en ? "Coming soon" : "Próximamente"}</p>
        <p className="mt-1 text-sm text-white/75">{en ? `This ${kind} will unlock soon.`
          : kind === "photo" ? "Esta foto se desbloqueará pronto." : `Este ${kind === "album" ? "álbum" : "video"} se desbloqueará pronto.`}</p>
      </div>
    </div>
  );
}
