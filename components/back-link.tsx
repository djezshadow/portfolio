import Link from "@/components/portfolio-link";

export function BackLink({ href, children, preserveTrack = true }: { href: string; children: React.ReactNode; preserveTrack?: boolean }) {
  return <Link href={preserveTrack ? href : { pathname: href }} className="group inline-flex min-h-11 touch-manipulation items-center gap-1.5 rounded-full text-sm underline-offset-4 hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-4 sm:rounded-none sm:underline">
    <span aria-hidden="true" className="glass glass-distort pointer-events-none inline-flex size-12 shrink-0 items-center justify-center rounded-full text-[var(--accent)] group-active:brightness-95 motion-safe:transition-[scale,filter] motion-safe:duration-150 motion-safe:group-active:scale-90 sm:hidden">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
        className="size-5 motion-safe:transition-transform motion-safe:duration-150 motion-safe:group-active:-translate-x-0.5">
        <path d="M19 12H5m7 7-7-7 7-7" />
      </svg>
    </span>
    <span aria-hidden="true" className="hidden sm:inline">←</span>
    <span className="sr-only sm:not-sr-only">{children}</span>
  </Link>;
}
