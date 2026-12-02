import { cookies } from "next/headers";
import Link from "next/link";
import { verifySessionToken, SESSION_COOKIE_NAME } from "@/lib/auth";
import { isVisitorView } from "@/lib/public-admin";
import { setVisitorView } from "@/app/admin/view-mode";
import { LogoutButton } from "./admin/logout-button";

/**
 * Se renderiza en el layout raíz, así que aparece en CUALQUIER página
 * (pública o /admin) mientras haya una sesión de admin activa — un
 * visitante normal (sin sesión) nunca lo ve.
 */
export async function AdminModeBadge() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE_NAME)?.value;
  const isAdmin = token ? await verifySessionToken(token) : false;

  if (!isAdmin) return null;

  const visitor = await isVisitorView();

  return (
    <div className="glass fixed bottom-4 left-4 z-[150] flex max-w-[calc(100%-2rem)] flex-wrap items-center gap-2 rounded-2xl px-3 py-2 font-mono text-xs sm:rounded-full">
      <span className="h-1.5 w-1.5 rounded-full bg-accent" />
      <span className="text-[var(--ink-muted)]">{visitor ? "Vista visitante" : "Admin"}</span>
      <Link href="/admin" data-cursor="magnetic" className="text-accent underline">
        Panel
      </Link>
      <form action={setVisitorView.bind(null, !visitor)}>
        <button type="submit" className="underline underline-offset-2">{visitor ? "Ver como Admin" : "Ver como visitante"}</button>
      </form>
      <LogoutButton />
    </div>
  );
}
