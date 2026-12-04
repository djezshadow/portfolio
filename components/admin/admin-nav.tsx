"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { portfolioTrack, type PortfolioTrack } from "@/lib/portfolio-track";
import { LogoutButton } from "./logout-button";
import { ThemeToggle } from "@/components/theme-toggle";

export function AdminNav() {
  const pathname = usePathname();
  if (pathname === "/admin/login") return null;
  return <Suspense fallback={<AdminNavigation />}>
    <ScopedAdminNavigation />
  </Suspense>;
}

function ScopedAdminNavigation() {
  const query = useSearchParams();
  const pathname = usePathname();
  const [pendingCount, setPendingCount] = useState(0);

  useEffect(() => {
    const lifetime = new AbortController();
    let loading = false;

    async function updateCount() {
      if (document.hidden || loading) return;
      loading = true;
      try {
        const response = await fetch("/admin/notificaciones/contador", {
          cache: "no-store", redirect: "error", signal: lifetime.signal,
        });
        if (!response.ok) return;
        const { count } = await response.json();
        if (!lifetime.signal.aborted && Number.isSafeInteger(count)) setPendingCount(count);
      } catch {
        // Conservá el último valor si falla una consulta y reintentá en el próximo ciclo.
      } finally {
        loading = false;
      }
    }

    void updateCount();
    const interval = window.setInterval(updateCount, 30_000);
    document.addEventListener("visibilitychange", updateCount);
    return () => {
      lifetime.abort();
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", updateCount);
    };
  }, [pathname]);

  return <AdminNavigation track={portfolioTrack(query.get("recorrido"))} showSelector pendingCount={pendingCount} />;
}

function AdminNavigation({ track, showSelector = false, pendingCount = 0 }: {
  track?: PortfolioTrack; showSelector?: boolean; pendingCount?: number;
}) {
  const router = useRouter();
  const query = track ? `?recorrido=${track}` : "";

  return (
    <nav className="sticky top-10 z-40 flex border-b border-[var(--glass-border)] bg-[var(--bg)] items-center justify-between gap-3 px-4 py-3 sm:px-6">
      {showSelector && <select aria-label="Recorrido de Admin" value={track ?? ""}
        className="shrink-0 rounded-lg border border-[var(--glass-border)] bg-[var(--bg)] px-2 py-2 text-sm"
        onChange={(event) => {
          const selected = portfolioTrack(event.target.value);
          router.push(selected ? `/admin?recorrido=${selected}` : "/admin");
        }}>
        <option value="">General</option>
        <option value="fotos">Fotos</option>
        <option value="videos">Videos</option>
      </select>}
      <div className="flex items-center gap-4 overflow-x-auto whitespace-nowrap font-mono text-sm [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <Link href={`/admin${query}`} data-cursor="magnetic">Admin</Link>
        <Link href={`/admin/destacados${query}`}>Destacados</Link>
        <Link href={`/admin/archivo${query}`} data-cursor="magnetic">Archivo</Link>
        <Link href={`/admin/privado${query}`} data-cursor="magnetic">Álbumes privados</Link>
        <Link href={`/admin/recorridos${query}`}>Fotos y Videos</Link>
        <Link href={`/admin/moderadores${query}`}>Moderadores</Link>
        <Link href={`/admin/notificaciones${query}`} className="inline-flex items-center gap-1.5"
          aria-label={pendingCount > 0 ? `Notificaciones, ${pendingCount} pendientes` : undefined}>
          Notificaciones
          {pendingCount > 0 && <span aria-hidden="true"
            className="inline-flex min-h-5 min-w-5 items-center justify-center rounded-full bg-[var(--accent)] px-1.5 text-xs font-bold tabular-nums text-[var(--bg)]">
            {pendingCount}
          </span>}
        </Link>
        <Link href={`/admin/categorias${query}`} data-cursor="magnetic">Categorías</Link>
        <Link href={`/admin/colaboradores${query}`} data-cursor="magnetic">Colaboradores</Link>
        <Link href={`/admin/tipos-colaborador${query}`} data-cursor="magnetic">Tipos de relación</Link>
        <Link href={`/admin/configuracion${query}`} data-cursor="magnetic">Configuración</Link>
        <Link href={`/admin/sobre-mi${query}`} data-cursor="magnetic">Sobre mí</Link>
        <Link href={`/admin/cv${query}`} data-cursor="magnetic">CV</Link>
        <Link href={`/admin/carga${query}`} data-cursor="magnetic">Carga</Link>
        <Link href={`/admin/navbar${query}`} data-cursor="magnetic">Navbar</Link>
        <Link href={`/admin/instagram${query}`} data-cursor="magnetic">Instagram</Link>
        <Link href={`/admin/novedades${query}`} data-cursor="magnetic">Novedades</Link>
        <Link href={`/admin/error-404${query}`} data-cursor="magnetic">Página 404</Link>
        <Link href={`/admin/error-503${query}`} data-cursor="magnetic">Mantenimiento 503</Link>
        <Link href={`/admin/proyectos/nuevo${query}`} data-cursor="magnetic" className="text-accent">
          + Nuevo
        </Link>
        <Link href={`/es${query}`} data-cursor="magnetic" className="text-[var(--ink-muted)]">
          Ver sitio
        </Link>
      </div>
      <div className="flex shrink-0 items-center gap-3">
        <ThemeToggle />
        <LogoutButton />
      </div>
    </nav>
  );
}
