import type { Metadata } from "next";

export const metadata: Metadata = { title: "Moderación", robots: { index: false, follow: false } };

export default function ModeratorLayout({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto max-w-5xl space-y-6 px-5 pb-12 pt-8 sm:px-8">{children}</div>;
}
