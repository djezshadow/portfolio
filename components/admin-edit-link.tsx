import Link from "next/link";

export const editPencilClass = "absolute right-3 top-3 z-30 grid size-10 shrink-0 place-items-center rounded-full border border-white/30 bg-neutral-950/85 text-white shadow-md hover:bg-neutral-800 focus-visible:outline-2 focus-visible:outline-offset-2";

export function PencilIcon() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="m14 5 5 5M4 20l5-1 11-11a2.1 2.1 0 0 0-3-3L6 16l-2 4Z" />
  </svg>;
}

export function AdminEditLink({ href, label, inline = false }: { href: string; label: string; inline?: boolean }) {
  return <Link href={href} aria-label={label} title={label} className={inline
    ? "glass inline-flex min-h-10 items-center gap-2 rounded-full px-3 text-sm hover:text-accent"
    : editPencilClass}>
    <PencilIcon />
    {inline && label}
  </Link>;
}
