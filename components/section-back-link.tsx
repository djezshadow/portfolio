"use client";

import { usePathname } from "next/navigation";
import { BackLink } from "./back-link";

export function SectionBackLink({ section }: { section: "public" | "admin" | "moderator" }) {
  const [, root, page, detail] = usePathname().split("/");

  if (section === "public") {
    // Las fichas y confirmaciones tienen un enlace propio con su destino contextual.
    const hasHomeParent = page === "categoria" ? Boolean(detail)
      : !detail && ["colaboradores", "contacto", "privado", "sobre-mi"].includes(page);
    if (!hasHomeParent) return null;
    const en = root === "en";
    return <div className="mx-auto w-full max-w-6xl px-6 pt-4">
      <BackLink href={`/${root}`}>{en ? "Home" : "Inicio"}</BackLink>
    </div>;
  }

  if (section === "moderator") {
    return page ? null : <div><BackLink href="/es">Inicio</BackLink></div>;
  }

  const parent = detail && (page === "categorias" || page === "colaboradores") ? page : null;
  const href = !page || page === "login" ? "/es" : parent ? `/admin/${parent}` : "/admin";
  const label = !page || page === "login" ? "Inicio"
    : parent === "categorias" ? "Categorías" : parent === "colaboradores" ? "Colaboradores" : "Panel de Admin";
  return <div className="mx-auto w-full max-w-6xl px-6 pt-4"><BackLink href={href}>{label}</BackLink></div>;
}
