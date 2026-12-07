"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { put, del } from "@vercel/blob";
import sharp from "sharp";
import { collaboratorVisibility } from "@/lib/collaborator-visibility";
import { prisma } from "@/lib/prisma";
import { verifySessionToken, SESSION_COOKIE_NAME } from "@/lib/auth";
import { isManagedBlob } from "@/lib/managed-blob";

async function assertAdmin() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE_NAME)?.value;
  const valid = token ? await verifySessionToken(token) : false;
  if (!valid) throw new Error("No autorizado");
}

async function saveSquareLogo(source: Buffer, formData: FormData) {
  const { data, info } = await sharp(source, { limitInputPixels: 24_000_000 })
    .rotate().toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  const size = Math.min(width, height);
  const fraction = (field: string) => {
    const value = formData.get(field);
    const number = typeof value === "string" && value.trim() ? Number(value) : NaN;
    return Number.isFinite(number) ? Math.max(0, Math.min(100, number)) / 100 : 0.5;
  };
  const webp = await sharp(data)
    .extract({
      left: Math.round((width - size) * fraction("logoX")),
      top: Math.round((height - size) * fraction("logoY")),
      width: size, height: size,
    })
    .resize(400, 400, { withoutEnlargement: true })
    .webp({ quality: 85 }).toBuffer();
  const blob = await put("collaborators/logo.webp", webp, {
    access: "public", contentType: "image/webp", addRandomSuffix: true,
  });
  return blob.url;
}

export async function createCollaborator(formData: FormData) {
  await assertAdmin();

  const name = String(formData.get("name") ?? "").trim();
  if (!name) throw new Error("Falta el nombre.");

  const type = String(formData.get("type") ?? "").trim() || "creative";
  const instagram = (formData.get("instagram") as string) || null;
  const website = (formData.get("website") as string) || null;

  let logoUrl: string | null = null;
  const logo = formData.get("logo");
  if (logo instanceof File && logo.size > 0) {
    logoUrl = await saveSquareLogo(Buffer.from(await logo.arrayBuffer()), formData);
  }

  await prisma.collaborator.create({
    data: { name, type, instagram, website, logoUrl, portfolioVisibility: collaboratorVisibility(formData.get("portfolioVisibility")) },
  });

  revalidatePath("/[locale]", "layout");
  revalidatePath("/admin/colaboradores");
  redirect("/admin/colaboradores");
}

export async function updateCollaborator(collaboratorId: string, formData: FormData) {
  await assertAdmin();

  const name = String(formData.get("name") ?? "").trim();
  if (!name) throw new Error("Falta el nombre.");

  const type = String(formData.get("type") ?? "").trim() || "creative";
  const instagram = (formData.get("instagram") as string) || null;
  const website = (formData.get("website") as string) || null;

  const data: Record<string, unknown> = { name, type, instagram, website };
  if (formData.has("portfolioVisibility")) data.portfolioVisibility = collaboratorVisibility(formData.get("portfolioVisibility"));

  const logo = formData.get("logo");
  if (logo instanceof File && logo.size > 0) {
    data.logoUrl = await saveSquareLogo(Buffer.from(await logo.arrayBuffer()), formData);
  } else if (formData.get("reframeLogo") === "1") {
    const collaborator = await prisma.collaborator.findUnique({
      where: { id: collaboratorId }, select: { logoUrl: true },
    });
    const source = collaborator?.logoUrl;
    if (!source || !isManagedBlob(source)) throw new Error("Volvé a subir el logo para encuadrarlo.");
    const response = await fetch(source, { redirect: "error", signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error("No se pudo cargar el logo guardado.");
    data.logoUrl = await saveSquareLogo(Buffer.from(await response.arrayBuffer()), formData);
  }

  await prisma.collaborator.update({ where: { id: collaboratorId }, data });

  revalidatePath("/[locale]", "layout");
  revalidatePath("/admin/colaboradores");
  redirect("/admin/colaboradores");
}

export async function deleteCollaborator(collaboratorId: string, _formData: FormData) {
  await assertAdmin();

  const collaborator = await prisma.collaborator.findUnique({ where: { id: collaboratorId } });
  if (collaborator?.logoUrl) {
    try {
      await del(collaborator.logoUrl);
    } catch {
      // ignorar si ya no existe
    }
  }

  await prisma.collaborator.delete({ where: { id: collaboratorId } });

  revalidatePath("/[locale]", "layout");
  revalidatePath("/admin/colaboradores");
  redirect("/admin/colaboradores");
}
