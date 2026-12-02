import { Prisma } from "@prisma/client";
import { del } from "@vercel/blob";
import { prisma } from "@/lib/prisma";
import { isManagedBlob } from "@/lib/managed-blob";

export const fields = [
  ["Media", "url"], ["Media", "bakedThumbUrl"], ["Media", "bakedFullUrl"],
  ["Category", "coverImageUrl"], ["MediaGroup", "coverImageUrl"],
  ["Collaborator", "logoUrl"], ["Project", "logoUrl"],
  ["Profile", "photoUrl"], ["InstagramPost", "coverImageUrl"],
  ["UpdateLogEntry", "imageUrl"], ["UpdateFeedOverride", "imageUrlOverride"],
  ["SiteSettings", "aboutImageUrl"], ["SiteSettings", "notFoundImageUrl"],
] as const;

// Only identifiers from the fixed list above enter these queries.
export const references = Prisma.join(fields.map(([table, column]) => Prisma.sql`
  SELECT ${Prisma.raw(`"${column}"`)} AS url FROM ${Prisma.raw(`"${table}"`)}
`), " UNION ALL ");

export const protectedReferences = Prisma.sql`
  ${references}
  UNION ALL SELECT "watermarkUrl" FROM "SiteSettings"
  UNION ALL SELECT "logoNoirUrl" FROM "SiteSettings"
  UNION ALL SELECT "logoNeonUrl" FROM "SiteSettings"
  UNION ALL SELECT "loadingAnimationUrl" FROM "SiteSettings"
  UNION ALL SELECT "maintenanceImageUrl" FROM "SiteSettings"
  UNION ALL SELECT url FROM "ResponsiveCover"
  UNION ALL
  SELECT entry->>'coverUrl' FROM "SiteSettings"
  CROSS JOIN LATERAL (VALUES ("selectedWorkEntries"), ("photoSelectedWork"), ("videoSelectedWork")) AS selections(selection)
  CROSS JOIN LATERAL jsonb_array_elements(
    CASE jsonb_typeof(selection)
      WHEN 'array' THEN selection
      WHEN 'object' THEN CASE WHEN jsonb_typeof(selection->'entries') = 'array'
        THEN selection->'entries' ELSE '[]'::jsonb END
      ELSE '[]'::jsonb
    END
  ) AS selected(entry)
`;

export async function cleanOriginal(url: string, result: { deleted: number; errors: string[] }) {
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
