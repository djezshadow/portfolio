"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "@/components/portfolio-link";
import { PortfolioDialog } from "./portfolio-dialog";
import { AdminEditLink } from "./admin-edit-link";
import { requestCollaboratorWorkTop } from "./collaborator-work-scroll";

type Participant = {
  id: string;
  name: string | null;
  role: string | null;
  roleEn: string | null;
  instagram: string | null;
  website: string | null;
};

type Collaborator = {
  id: string;
  name: string;
  logoUrl: string | null;
  instagram: string | null;
  website: string | null;
  participants?: Participant[];
};

export function CollaboratorCard({
  collaborator,
  size = "md",
  locale = "es",
  admin = false,
}: {
  collaborator: Collaborator;
  size?: "sm" | "md";
  locale?: "es" | "en";
  admin?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const participants = collaborator.participants ?? [];
  const workHref = `/${locale}/colaboradores/${collaborator.id}`;
  const dim = size === "sm" ? "h-14 w-14" : "h-24 w-24 sm:h-28 sm:w-28";
  // Ancho fijo del ítem completo (icono + nombre) para que un nombre largo
  // no empuje ni desacomode al resto de la grilla — el texto se acomoda
  // en hasta 2 líneas adentro de ese ancho en vez de estirar la columna.
  const itemWidth = size === "sm" ? "w-16" : "w-24 sm:w-28";

  return (
    <div className="relative">
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        data-cursor="magnetic"
        className={`flex ${itemWidth} flex-col items-center gap-2`}
        aria-label={collaborator.name}
      >
        {collaborator.logoUrl ? (
          <div className={`relative ${dim} overflow-hidden rounded-full bg-black/10 transition-transform hover:scale-105`}>
            <Image src={collaborator.logoUrl} alt={collaborator.name} fill className="object-cover" />
          </div>
        ) : (
          <div
            className={`flex ${dim} items-center justify-center rounded-full bg-black/10 font-display text-xl transition-transform hover:scale-105`}
          >
            {collaborator.name.charAt(0)}
          </div>
        )}
        {size === "md" && (
          <span className="line-clamp-2 w-full break-words font-mono text-[11px] leading-tight text-[var(--ink-muted)]">
            {collaborator.name}
          </span>
        )}
      </button>
      {admin && <AdminEditLink href={`/admin/colaboradores/${collaborator.id}`} label="Editar colaborador" />}

      {open && <PortfolioDialog title={collaborator.name} quiet onClose={() => setOpen(false)} closeLabel={locale === "en" ? "Close" : "Cerrar"}>
              <div className="w-full space-y-2">
                <Link href={workHref} scroll={false} onNavigate={() => requestCollaboratorWorkTop(workHref)} onClick={(event) => {
                  if (event.defaultPrevented) return;
                  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                  // Cerrá el diálogo antes de navegar para que no restaure el foco después del salto.
                  event.currentTarget.closest("dialog")?.close();
                  setOpen(false);
                }}
                  className="block rounded-full bg-[var(--accent)] px-4 py-3 font-medium text-[var(--bg)]">
                  {locale === "en" ? "See projects together" : "Ver trabajos juntos"}
                </Link>
              </div>
              {(collaborator.website || collaborator.instagram) && <section className="mt-5 border-t border-[var(--glass-border)] pt-4">
                <h3 className="mb-2 text-sm font-medium">{locale === "en" ? "Web and social" : "Web y redes"}</h3>
                <div className="flex flex-wrap justify-center gap-2">
                {collaborator.website && (
                  <a
                    href={collaborator.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-cursor="magnetic"
                    className="inline-flex min-h-10 items-center rounded-lg border border-[var(--glass-border)] px-3 text-sm hover:underline"
                  >
                    {locale === "en" ? "Website" : "Sitio web"} ↗
                  </a>
                )}
                {collaborator.instagram && (
                  <a
                    href={collaborator.instagram}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-cursor="magnetic"
                    className="inline-flex min-h-10 items-center rounded-lg border border-[var(--glass-border)] px-3 text-sm hover:underline"
                  >
                    Instagram ↗
                  </a>
                )}
                </div>
              </section>}

              {participants.length > 0 && (
                <div className="mt-5 w-full space-y-3 border-t border-[var(--glass-border)] pt-4">
                  <p className="font-mono text-[10px] uppercase text-[var(--ink-muted)]">
                    {locale === "en" ? "Team" : "Participantes"}
                  </p>
                  {participants.map((p) => {
                    const role = locale === "en" ? p.roleEn || p.role : p.role;
                    return (
                      <div key={p.id} className="flex items-center justify-between gap-2 text-left">
                        <div>
                          {p.name && <p className="font-mono text-xs">{p.name}</p>}
                          {role && <p className="font-mono text-[10px] text-[var(--ink-muted)]">{role}</p>}
                        </div>
                        <div className="flex shrink-0 gap-2">
                          {p.website && (
                            <a
                              href={p.website}
                              target="_blank"
                              rel="noopener noreferrer"
                              data-cursor="magnetic"
                              className="font-mono text-[10px] text-accent underline"
                            >
                              Web
                            </a>
                          )}
                          {p.instagram && (
                            <a
                              href={p.instagram}
                              target="_blank"
                              rel="noopener noreferrer"
                              data-cursor="magnetic"
                              className="font-mono text-[10px] text-accent underline"
                            >
                              IG
                            </a>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

      </PortfolioDialog>}
    </div>
  );
}
