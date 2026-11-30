import { getSiteSettings } from "@/lib/site-settings";
import { updateMaintenanceMode, updateNotFoundPage } from "./actions";
import { NotFoundForm } from "@/components/admin/not-found-form";
import { SubmitButton } from "@/components/admin/submit-button";
import { isMaintenanceForced } from "@/lib/site-status";

export const dynamic = "force-dynamic";

export default async function Error404AdminPage() {
  let settings = {
    notFoundTitle: null as string | null,
    notFoundTitleEn: null as string | null,
    notFoundMessage: null as string | null,
    notFoundMessageEn: null as string | null,
    notFoundImageUrl: null as string | null,
    notFoundImageLayout: null as unknown,
    maintenanceEnabled: false,
  };

  try {
    settings = await getSiteSettings();
  } catch (err) {
    console.error("No se pudo leer la config de 404 (¿corriste prisma db push?):", err);
  }

  return (
    <div className="mx-auto max-w-6xl px-6 py-16">
      <h1 className="mb-2 font-display text-3xl">Página 404</h1>
      <p className="mb-8 text-sm text-[var(--ink-muted)]">
        Lo que ve un visitante cuando entra a un link roto o una página que no existe.
      </p>
      <form action={updateMaintenanceMode} className="glass mb-6 space-y-3 rounded-2xl p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-display text-xl">Modo mantenimiento</h2>
          <span className="rounded-full border border-[var(--glass-border)] px-2 py-1 text-xs">
            {settings.maintenanceEnabled || isMaintenanceForced() ? "Activo" : "Desactivado"}
          </span>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="maintenanceEnabled" defaultChecked={settings.maintenanceEnabled} />
          Cerrar el portfolio al público
        </label>
        <p className="text-xs text-[var(--ink-muted)]">
          El sitio mostrará la pantalla de mantenimiento con la imagen de la 404. Podés seguir usando Admin y reabrir el sitio desde acá.
        </p>
        {isMaintenanceForced() && <p className="text-xs text-accent">La variable PORTFOLIO_MAINTENANCE también está activada.</p>}
        <SubmitButton>Guardar modo mantenimiento</SubmitButton>
      </form>
      <NotFoundForm action={updateNotFoundPage} initial={settings} />
    </div>
  );
}
