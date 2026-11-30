import Link from "next/link";

export function BackLink({ href, children }: { href: string; children: React.ReactNode }) {
  return <Link href={href} className="inline-flex min-h-11 items-center gap-1.5 text-sm underline underline-offset-4 hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-4">
    <span aria-hidden="true">←</span>{children}
  </Link>;
}
