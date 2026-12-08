"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { put, del } from "@vercel/blob";
import sharp from "sharp";
import { prisma } from "@/lib/prisma";
import { verifySessionToken, SESSION_COOKIE_NAME } from "@/lib/auth";
import { parseVideoUrl } from "@/lib/video-url";

function readFallbackVideo(formData: FormData, section: string) {
  const raw = section === "feed" ? String(formData.get("fallbackYoutubeUrl") ?? "").trim() : "";
  if (!raw) return { id: null, vertical: false, preferred: false };
  const video = parseVideoUrl(raw);
  if (video?.provider !== "youtube") return { error: "Ingresá un enlace válido de YouTube para el video alternativo." };
  const vertical = /^https?:\/\/[^/]+\/shorts\//i.test(raw) || formData.get("fallbackYoutubeVertical") === "on";
  return { id: video.videoId, vertical, preferred: formData.get("preferYoutube") === "on" };
}

async function assertAdmin() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE_NAME)?.value;
  const valid = token ? await verifySessionToken(token) : false;
  if (!valid) throw new Error("No autorizado");
}

// Devuelve el link normalizado o un error (en vez de tirar throw — ver
// por qué en addInstagramPost). `mode: "embeddable"` exige que sea un
// post o reel (único formato que el embed público de Instagram soporta,
// se usa para "Feed"); `mode: "any"` solo exige que sea instagram.com,
// para "Destacadas" — como esas NO se embeben (Instagram no lo permite
// para Historias/Destacadas), solo hace falta un link válido al que
// redirigir al tocar el círculo.
function normalizeInstagramUrl(raw: string, mode: "embeddable" | "any"): { url: string } | { error: string } {
  const trimmed = raw.trim();
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return { error: "Ese link no es una URL válida." };
  }
  if (!/(^|\.)instagram\.com$/.test(url.hostname.replace(/^www\./, ""))) {
    return { error: "Tiene que ser un link de instagram.com." };
  }
  if (mode === "embeddable" && !/^\/(p|reel)\//.test(url.pathname)) {
    return { error: "El link tiene que apuntar a un post (/p/...) o un reel (/reel/...)." };
  }
  // Para destacadas devolvemos la URL tal cual la pegaste (con su query
  // string original, ej. ?igsi=...) — a diferencia del feed, acá no
  // reconstruimos el path porque el link de destacadas puede depender de
  // esos parámetros para resolver bien del lado de Instagram.
  return { url: mode === "embeddable" ? `https://www.instagram.com${url.pathname}` : trimmed };
}

export async function updateInstagramSettings(formData: FormData) {
  await assertAdmin();

  const enabled = formData.get("instagramFeedEnabled") === "on";
  const handle = (formData.get("instagramHandle") as string)?.trim().replace(/^@/, "") || null;
  const title = (formData.get("instagramFeedTitle") as string)?.trim() || null;
  const titleEn = (formData.get("instagramFeedTitleEn") as string)?.trim() || null;

  await prisma.siteSettings.upsert({
    where: { id: "default" },
    update: { instagramFeedEnabled: enabled, instagramHandle: handle, instagramFeedTitle: title, instagramFeedTitleEn: titleEn },
    create: {
      id: "default",
      instagramFeedEnabled: enabled,
      instagramHandle: handle,
      instagramFeedTitle: title,
      instagramFeedTitleEn: titleEn,
    },
  });

  revalidatePath("/admin/instagram");
  revalidatePath("/", "layout");
}

export async function addInstagramPost(formData: FormData): Promise<{ ok: boolean; error?: string }> {
  await assertAdmin();

  const rawUrl = String(formData.get("url") ?? "");
  if (!rawUrl.trim()) return { ok: false, error: "Falta el link." };
  const section = formData.get("section") === "highlight" ? "highlight" : "feed";
  const fallback = readFallbackVideo(formData, section);
  if (fallback.error) return { ok: false, error: fallback.error };
  const normalized = normalizeInstagramUrl(rawUrl, section === "highlight" ? "any" : "embeddable");
  if ("error" in normalized) return { ok: false, error: normalized.error };
  const url = normalized.url;
  const title = (formData.get("title") as string)?.trim() || null;
  const caption = (formData.get("caption") as string)?.trim() || null;
  const captionEn = String(formData.get("captionEn") ?? "").trim() || null;
  const image = formData.get("image") as File | null;

  if (section === "highlight" && (!image || image.size === 0)) {
    return { ok: false, error: "Las destacadas necesitan una foto de portada (círculo) — Instagram no deja mostrar la real." };
  }

  let coverImageUrl: string | null = null;
  try {
    if (image && image.size > 0) {
      const buffer = Buffer.from(await image.arrayBuffer());
      const webp = await sharp(buffer)
        .rotate().resize(section === "highlight" ? { width: 400, height: 400, fit: "cover" } : { width: 960, height: 960, fit: "inside", withoutEnlargement: true })
        .webp({ quality: 85 })
        .toBuffer();
      const blob = await put(`instagram/cover-${Date.now()}.webp`, webp, {
        access: "public",
        contentType: "image/webp",
      });
      coverImageUrl = blob.url;
    }

    // No usamos throw acá: en producción, Next.js siempre reemplaza el
    // mensaje de cualquier error lanzado desde una Server Action por un
    // texto genérico ("An error occurred...") antes de que llegue al
    // cliente — es una medida de seguridad para no filtrar detalles
    // internos por accidente, pero de paso nos tapaba el mensaje real acá.
    // Devolviendo el error como dato normal (no como excepción), Next lo
    // deja pasar tal cual lo escribimos.
    const count = await prisma.instagramPost.count({ where: { section } });
    await prisma.instagramPost.create({ data: { url, title, caption, captionEn, section, order: count, coverImageUrl,
      collaborations: { create: instagramCollaborations(formData, section) ?? [] },
      fallbackYoutubeId: fallback.id, fallbackYoutubeVertical: fallback.vertical, preferYoutube: fallback.preferred } });
  } catch (err) {
    console.error("Error en addInstagramPost:", err);
    // P2021 = "la tabla no existe" — el caso más probable si acabás de
    // agregar este modelo al schema y todavía no corriste
    // `npx prisma db push` contra la base de datos real.
    const code = (err as { code?: string } | null)?.code;
    if (code === "P2021") {
      return {
        ok: false,
        error:
          "Falta sincronizar la base de datos: corré 'npx prisma db push' (con tu DATABASE_URL de producción) y volvé a intentar.",
      };
    }
    return { ok: false, error: err instanceof Error ? err.message : "No se pudo guardar el post." };
  }

  revalidatePath("/admin/instagram");
  revalidatePath("/", "layout");
  return { ok: true };
}

function instagramCollaborations(formData: FormData, section: string) {
  if (section !== "feed" || !formData.has("editCollaborations")) return undefined;
  return [...new Set(formData.getAll("collaboratorId"))]
    .filter((id): id is string => typeof id === "string" && Boolean(id))
    .map((collaboratorId) => ({ collaboratorId }));
}

export async function updateInstagramPost(postId: string, formData: FormData): Promise<{ ok: boolean; error?: string }> {
  await assertAdmin();

  const current = await prisma.instagramPost.findUnique({ where: { id: postId } });
  if (!current) return { ok: false, error: "No se encontró el post." };
  const fallback = readFallbackVideo(formData, current.section);
  if (fallback.error) return { ok: false, error: fallback.error };

  const rawUrl = String(formData.get("url") ?? "");
  if (!rawUrl.trim()) return { ok: false, error: "Falta el link." };
  const normalized = normalizeInstagramUrl(rawUrl, current.section === "highlight" ? "any" : "embeddable");
  if ("error" in normalized) return { ok: false, error: normalized.error };
  const url = normalized.url;
  const title = (formData.get("title") as string)?.trim() || null;
  const caption = (formData.get("caption") as string)?.trim() || null;
  const captionEn = String(formData.get("captionEn") ?? "").trim() || null;
  const image = formData.get("image") as File | null;

  let coverImageUrl = current.coverImageUrl;

  try {
    if (image && image.size > 0) {
      const buffer = Buffer.from(await image.arrayBuffer());
      const webp = await sharp(buffer).resize({ width: 400, height: 400, fit: "cover" }).webp({ quality: 85 }).toBuffer();
      const blob = await put(`instagram/cover-${Date.now()}.webp`, webp, { access: "public", contentType: "image/webp" });
      coverImageUrl = blob.url;
    }

    if (current.section === "highlight" && !coverImageUrl) {
      return { ok: false, error: "Las destacadas necesitan una foto de portada (círculo)." };
    }

    const collaborations = instagramCollaborations(formData, current.section);
    await prisma.instagramPost.update({ where: { id: postId }, data: { url, title, caption, captionEn, coverImageUrl,
      ...(collaborations && { collaborations: { deleteMany: {}, create: collaborations } }),
      fallbackYoutubeId: fallback.id, fallbackYoutubeVertical: fallback.vertical, preferYoutube: fallback.preferred } });
    if (current.coverImageUrl && current.coverImageUrl !== coverImageUrl) {
      await del(current.coverImageUrl).catch((error) => console.error("No se pudo borrar la portada anterior de Instagram:", error));
    }
  } catch (err) {
    console.error("Error en updateInstagramPost:", err);
    return { ok: false, error: err instanceof Error ? err.message : "No se pudo guardar el cambio." };
  }

  revalidatePath("/admin/instagram");
  revalidatePath("/", "layout");
  return { ok: true };
}

/**
 * Reordena TODOS los posts de UNA sección (Feed o Destacadas) de una —
 * pedido: "poder arrastrar para acomodar la posición". Igual que
 * reorderMedia en proyectos: recibe la lista completa de IDs ya en el
 * orden final que arma el arrastre en el navegador.
 */
export async function reorderInstagramPosts(orderedIds: string[]) {
  await assertAdmin();
  if (orderedIds.length === 0) return;

  await prisma.$transaction(
    orderedIds.map((id, index) => prisma.instagramPost.update({ where: { id }, data: { order: index } }))
  );

  revalidatePath("/admin/instagram");
  revalidatePath("/", "layout");
}

export async function deleteInstagramPost(postId: string, _formData: FormData) {
  await assertAdmin();
  try {
    const post = await prisma.instagramPost.findUnique({ where: { id: postId } });
    if (post?.coverImageUrl) {
      try {
        await del(post.coverImageUrl);
      } catch {
        // ignorar si ya no existe
      }
    }
    await prisma.instagramPost.delete({ where: { id: postId } });
  } catch (err) {
    console.error("Error en deleteInstagramPost:", err);
    return; // no hay feedback visual en el botón de borrar — no rompemos la página
  }
  revalidatePath("/admin/instagram");
  revalidatePath("/", "layout");
}

export async function moveInstagramPost(postId: string, direction: "up" | "down") {
  await assertAdmin();

  try {
    const post = await prisma.instagramPost.findUnique({ where: { id: postId } });
    if (!post) return;

    const siblings = await prisma.instagramPost.findMany({
      where: { section: post.section },
      orderBy: { order: "asc" },
    });
    const idx = siblings.findIndex((p: { id: string }) => p.id === postId);
    const swapWith = direction === "up" ? idx - 1 : idx + 1;
    if (swapWith < 0 || swapWith >= siblings.length) return;

    await prisma.$transaction([
      prisma.instagramPost.update({ where: { id: siblings[idx].id }, data: { order: siblings[swapWith].order } }),
      prisma.instagramPost.update({ where: { id: siblings[swapWith].id }, data: { order: siblings[idx].order } }),
    ]);
  } catch (err) {
    console.error("Error en moveInstagramPost:", err);
    return;
  }

  revalidatePath("/admin/instagram");
  revalidatePath("/", "layout");
}
