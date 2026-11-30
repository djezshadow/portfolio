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
      <p className="text-xs text-[var(--ink-muted)]">Podés seguir iniciando sesión en Admin y reabrir el portfolio desde acá.</p>
      {forced && <p className="text-xs text-accent">La variable PORTFOLIO_MAINTENANCE también está activada.</p>}
      <SubmitButton>Guardar modo mantenimiento</SubmitButton>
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
