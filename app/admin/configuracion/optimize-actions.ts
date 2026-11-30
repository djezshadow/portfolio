"use server";

import { revalidatePath } from "next/cache";
import { put, del } from "@vercel/blob";
import { Prisma } from "@prisma/client";
import sharp from "sharp";
import { prisma } from "@/lib/prisma";
import { isAdmin } from "@/lib/private-albums";
import { isManagedBlob } from "@/lib/managed-blob";
import { getSiteSettings } from "@/lib/site-settings";
import { bakeMediaWatermark } from "@/lib/watermark-bake";

export type OptimizeResult = {
  converted: number;
  deleted: number;
  skipped: number;
  errors: string[];
  cursor: string | null;
};

const fields = [
  ["Media", "url"], ["Media", "bakedThumbUrl"], ["Media", "bakedFullUrl"],
  ["Category", "coverImageUrl"], ["MediaGroup", "coverImageUrl"],
  ["Collaborator", "logoUrl"], ["Project", "logoUrl"],
  ["Profile", "photoUrl"], ["InstagramPost", "coverImageUrl"],
  ["UpdateLogEntry", "imageUrl"], ["UpdateFeedOverride", "imageUrlOverride"],
  ["SiteSettings", "aboutImageUrl"], ["SiteSettings", "notFoundImageUrl"],
] as const;

// Only identifiers from the fixed list above enter these queries.
const references = Prisma.join(fields.map(([table, column]) => Prisma.sql`
  SELECT ${Prisma.raw(`"${column}"`)} AS url FROM ${Prisma.raw(`"${table}"`)}
`), " UNION ALL ");

const protectedReferences = Prisma.sql`
  ${references}
  UNION ALL SELECT "watermarkUrl" FROM "SiteSettings"
  UNION ALL SELECT "logoNoirUrl" FROM "SiteSettings"
  UNION ALL SELECT "logoNeonUrl" FROM "SiteSettings"
  UNION ALL SELECT "loadingAnimationUrl" FROM "SiteSettings"
  UNION ALL SELECT "maintenanceImageUrl" FROM "SiteSettings"
  UNION ALL SELECT url FROM "ResponsiveCover"
  UNION ALL
  SELECT entry->>'coverUrl' FROM "SiteSettings"
  CROSS JOIN LATERAL jsonb_array_elements(
    CASE jsonb_typeof("selectedWorkEntries")
      WHEN 'array' THEN "selectedWorkEntries"
      WHEN 'object' THEN CASE WHEN jsonb_typeof("selectedWorkEntries"->'entries') = 'array'
        THEN "selectedWorkEntries"->'entries' ELSE '[]'::jsonb END
      ELSE '[]'::jsonb
    END
  ) AS selected(entry)
`;

type AlbumTarget = { kind: "private"; albumId: string } | { kind: "public"; projectId: string; groupId?: string | null };

export async function reduceAlbumWebps(target: AlbumTarget, quality: number, after: string | null = null) {
  if (!(await isAdmin())) throw new Error("No autorizado");
  if (![60, 70, 78].includes(quality)) throw new Error("Elegí una calidad válida.");
  const result = { processed: 0, changed: 0, bytesSaved: 0, skipped: 0, errors: 0, cursor: null as string | null };
  const paging = { id: { gt: after ?? "" } };
  const orderBy = { id: "asc" } as const;
  if (target.kind === "private") {
    const rows = await prisma.privatePhoto.findMany({
      where: { ...paging, albumId: target.albumId }, orderBy, take: 2,
      select: { id: true, bytes: true, webpQuality: true },
    });
    for (const photo of rows.slice(0, 1)) {
      result.processed++;
      try {
        const bytes = Buffer.from(photo.bytes);
        const output = photo.webpQuality !== null && photo.webpQuality <= quality ? null : await smallerWebp(bytes, quality);
        if (!output) { result.skipped++; continue; }
        const changed = await prisma.privatePhoto.updateMany({
          where: { id: photo.id, albumId: target.albumId, webpQuality: photo.webpQuality },
          data: { bytes: new Uint8Array(output), webpQuality: quality },
        });
        if (!changed.count) { result.skipped++; continue; }
        result.changed++;
        result.bytesSaved += bytes.length - output.length;
      } catch (error) {
        console.error("No se pudo reducir la foto privada", photo.id, error);
        result.errors++;
      }
    }
    if (rows.length > 1) result.cursor = rows[0].id;
  } else {
    const where = { projectId: target.projectId, groupId: target.groupId, type: "image" as const };
    const rows = await prisma.media.findMany({
      where: { ...where, ...paging }, orderBy, take: 2,
      select: { id: true, groupId: true, url: true, bakedThumbUrl: true, bakedFullUrl: true, webpQuality: true },
    });
    for (const photo of rows.slice(0, 1)) {
      result.processed++;
      if (photo.webpQuality !== null && photo.webpQuality <= quality) { result.skipped++; continue; }
      const uploads = new Map<string, { url: string; saved: number }>();
      let committed = false;
      try {
        const oldUrls = [photo.url, photo.bakedThumbUrl, photo.bakedFullUrl];
        for (const url of new Set(oldUrls)) {
          if (!url || !isManagedBlob(url) || !url.endsWith(".webp")) continue;
          const [refs] = await prisma.$queryRaw<{ count: number }[]>`
            SELECT count(*)::int AS count FROM (${protectedReferences}) AS photos WHERE url = ${url}
          `;
          if (refs.count > oldUrls.filter((old) => old === url).length) continue;
          const response = await fetch(url, { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(8000) });
          if (!response.ok) throw new Error("No se pudo leer la foto");
          const input = Buffer.from(await response.arrayBuffer());
          const output = await smallerWebp(input, quality);
          if (!output) continue;
          const blob = await put("media/optimized/albums/photo.webp", output, {
            access: "public", contentType: "image/webp", addRandomSuffix: true,
          });
          uploads.set(url, { url: blob.url, saved: input.length - output.length });
        }
        if (!uploads.size) { result.skipped++; continue; }
        const changed = await prisma.$transaction(async (tx) => {
          const updated = await tx.media.updateMany({
            where: { ...where, id: photo.id, groupId: photo.groupId, url: photo.url,
              bakedThumbUrl: photo.bakedThumbUrl, bakedFullUrl: photo.bakedFullUrl, webpQuality: photo.webpQuality },
            data: { webpQuality: quality, url: uploads.get(photo.url)?.url ?? photo.url,
              bakedThumbUrl: photo.bakedThumbUrl ? uploads.get(photo.bakedThumbUrl)?.url ?? photo.bakedThumbUrl : null,
              bakedFullUrl: photo.bakedFullUrl ? uploads.get(photo.bakedFullUrl)?.url ?? photo.bakedFullUrl : null },
          });
          if (updated.count) await tx.photoOriginalCleanup.createMany({
            data: [...uploads.keys()].map((url) => ({ url })), skipDuplicates: true,
          });
          return updated.count;
        });
        if (!changed) { result.skipped++; continue; }
        committed = true;
        result.changed++;
        for (const [url, replacement] of uploads) {
          const cleanup: Pick<OptimizeResult, "deleted" | "errors"> = { deleted: 0, errors: [] };
          await cleanOriginal(url, cleanup);
          if (cleanup.deleted) result.bytesSaved += replacement.saved;
          else result.errors++;
        }
      } catch (error) {
        console.error("No se pudo reducir la foto", photo.id, error);
        result.errors++;
      } finally {
        if (!committed) await Promise.allSettled([...uploads.values()].map(({ url }) => del(url)));
      }
    }
    if (rows.length > 1) result.cursor = rows[0].id;
  }
  if (!result.cursor) revalidatePath("/", "layout");
  return result;
}

async function smallerWebp(input: Buffer, quality: number) {
  const image = sharp(input, { limitInputPixels: 40_000_000 });
  const meta = await image.metadata();
  if (meta.format !== "webp" || (meta.pages ?? 1) > 1) return null;
  const output = await image.rotate().webp({ quality, effort: 4 }).toBuffer();
  return output.length < input.length ? output : null;
}

export async function optimizeExistingPhotos(after: string | null = null): Promise<OptimizeResult> {
  if (!(await isAdmin())) throw new Error("No autorizado");
  const result: OptimizeResult = { converted: 0, deleted: 0, skipped: 0, errors: [], cursor: null };
  if (!after) {
    const pending = await prisma.photoOriginalCleanup.findMany({ take: 4, orderBy: { url: "asc" } });
    for (const { url } of pending) await cleanOriginal(url, result);
  }

  const rows = await prisma.$queryRaw<{ url: string }[]>`
    SELECT DISTINCT url FROM (${references}) AS photos
    WHERE url > ${after ?? ""}
    ORDER BY url LIMIT 5
  `;

  for (const { url } of rows.slice(0, 4)) {
    if (!isManagedBlob(url) || /\.webp$/i.test(url)) {
      result.skipped++;
      continue;
    }

    try {
      const response = await fetch(url, { cache: "no-store", redirect: "error", signal: AbortSignal.timeout(8000) });
      if (!response.ok) throw new Error("No se pudo leer la foto");
      const source = Buffer.from(await response.arrayBuffer());
      const image = sharp(source, { limitInputPixels: 100_000_000 });
      const metadata = await image.metadata();
      if (!metadata.format || !["jpeg", "png", "webp", "tiff", "heif", "gif"].includes(metadata.format) || (metadata.pages ?? 1) > 1) {
        result.skipped++;
        continue;
      }
      const output = await image.rotate().resize({ width: 2400, height: 2400, fit: "inside", withoutEnlargement: true })
        .webp({ quality: 84 }).toBuffer();
      const replacement = await put("media/optimized/photo.webp", output, {
        access: "public", contentType: "image/webp", addRandomSuffix: true,
      });

      const changed = await prisma.$transaction(async (tx) => {
        let count = 0;
        for (const [table, column] of fields) {
          const field = Prisma.raw(`"${column}"`);
          count += await tx.$executeRaw`UPDATE ${Prisma.raw(`"${table}"`)} SET ${field} = ${replacement.url} WHERE ${field} = ${url}`;
        }
        if (count) await tx.photoOriginalCleanup.upsert({ where: { url }, create: { url }, update: {} });
        return count;
      });
      if (changed) {
        result.converted++;
        await cleanOriginal(url, result);
      } else {
        await del(replacement.url);
        result.skipped++;
      }
    } catch (error) {
      console.error("Error convirtiendo foto", url, error);
      result.errors.push(`No se pudo convertir ${new URL(url).pathname}`);
    }
  }

  if (rows.length > 4) result.cursor = rows[3].url;
  if (result.converted) revalidatePath("/", "layout");
  return result;
}

export async function refreshPhotoWatermarks(after: string | null): Promise<OptimizeResult> {
  if (!(await isAdmin())) throw new Error("No autorizado");
  const result: OptimizeResult = { converted: 0, deleted: 0, skipped: 0, errors: [], cursor: null };
  const [images, settings] = await Promise.all([
    prisma.media.findMany({ where: { type: "image", id: { gt: after ?? "" } }, orderBy: { id: "asc" }, take: 3 }),
    getSiteSettings(),
  ]);
  for (const image of images.slice(0, 2)) {
    try {
      await bakeMediaWatermark(image, settings);
      result.converted++;
    } catch (error) {
      console.error("Error actualizando la marca de agua", image.id, error);
      result.errors.push(`No se pudo actualizar la foto ${image.id}`);
    }
  }
  if (images.length > 2) result.cursor = images[1].id;
  if (result.converted) revalidatePath("/", "layout");
  return result;
}

async function cleanOriginal(url: string, result: Pick<OptimizeResult, "deleted" | "errors">) {
  try {
    const [reference] = await prisma.$queryRaw<{ url: string }[]>`
      SELECT url FROM (${protectedReferences}) AS photos WHERE url = ${url} LIMIT 1
    `;
    if (reference || !isManagedBlob(url)) return;
    await del(url);
    await prisma.photoOriginalCleanup.deleteMany({ where: { url } });
    result.deleted++;
  } catch (error) {
    console.error("Original pendiente de borrar", url, error);
    result.errors.push(`Quedó pendiente borrar ${url}`);
  }
}
