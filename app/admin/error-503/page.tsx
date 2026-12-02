import { getSiteSettings } from "@/lib/site-settings";
import { isMaintenanceForced } from "@/lib/site-status";
import { NotFoundForm } from "@/components/admin/not-found-form";
import { SubmitButton } from "@/components/admin/submit-button";
import { updateMaintenanceMode, updateMaintenancePage } from "../error-404/actions";

export const dynamic = "force-dynamic";

export default async function MaintenanceAdminPage() {
  const settings = await getSiteSettings().catch(() => null);
  const forced = isMaintenanceForced();
  return <div className="mx-auto max-w-6xl px-6 py-16">
    <h1 className="mb-2 font-display text-3xl">Página 503 · Mantenimiento</h1>
    <p className="mb-8 text-sm text-[var(--ink-muted)]">Configurá la pantalla que ven los visitantes cuando cerrás el portfolio temporalmente.</p>
    <form action={updateMaintenanceMode} className="glass mb-6 space-y-3 rounded-2xl p-5">
      <label className="flex flex-wrap items-center gap-2 text-sm">
        <input type="checkbox" name="maintenanceEnabled" defaultChecked={settings?.maintenanceEnabled} />
        Cerrar el portfolio al público
        <span className="rounded-full border border-[var(--glass-border)] px-2 py-1 text-xs">
          {settings?.maintenanceEnabled || forced ? "Activo" : "Desactivado"}
        </span>
      </label>
      <fieldset className="space-y-2">
        <legend className="mb-1 text-sm font-medium">Páginas disponibles durante el mantenimiento</legend>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="maintenanceAllowAbout" defaultChecked={settings?.maintenanceAllowAbout ?? true} /> Sobre mí
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="maintenanceAllowContact" defaultChecked={settings?.maintenanceAllowContact ?? true} /> Contacto
        </label>
        <p className="text-xs text-[var(--ink-muted)]">Las páginas habilitadas aparecen también en el pie del 503.</p>
      </fieldset>
      <p className="text-xs text-[var(--ink-muted)]">Con tu sesión de Admin activa podés seguir viendo el portfolio. Las visitas sin sesión de Admin ven esta pantalla de mantenimiento.</p>
      {forced && <p className="text-xs text-accent">La variable PORTFOLIO_MAINTENANCE también está activada.</p>}
      <SubmitButton>Guardar modo mantenimiento</SubmitButton>
      <a href="/es" className="inline-flex min-h-11 items-center text-sm text-accent underline underline-offset-4">Ver portfolio como Admin</a>
    </form>
    <NotFoundForm action={updateMaintenancePage} code="503" initial={{
      notFoundTitle: settings?.maintenanceTitle ?? null,
      notFoundTitleEn: settings?.maintenanceTitleEn ?? null,
      notFoundMessage: settings?.maintenanceMessage ?? null,
      notFoundMessageEn: settings?.maintenanceMessageEn ?? null,
      notFoundImageUrl: settings?.maintenanceImageUrl ?? null,
      notFoundImageLayout: settings?.maintenanceImageLayout,
    }} />
  </div>;
}
