import { createHash } from "node:crypto";
import { EncryptJWT, jwtDecrypt } from "jose";
import { prisma } from "@/lib/prisma";
import { chooseCover, isCoverVariant, type CoverVariant } from "@/lib/cover-variants";

function coverKey() {
  const secret = process.env.ADMIN_JWT_SECRET;
  if (!secret) throw new Error("Falta ADMIN_JWT_SECRET");
  return createHash("sha256").update("djez-public-cover-v1\0").update(secret).digest();
}

export async function protectedCover(source: string | null | undefined, owner?: string, inheritedOwner?: string) {
  const sources: Partial<Record<CoverVariant, string>> = {};
  if (owner) {
    const rows = await prisma.responsiveCover.findMany({
      where: { owner: { in: inheritedOwner ? [owner, inheritedOwner] : [owner] } },
    }).catch((error) => {
      console.error("No se pudieron cargar las variantes de portada", error);
      return [];
    });
    // Una portada adaptable propia debe verse en todos los dispositivos sin variante propia.
    const usesOwnUniversal = rows.some((row) => row.owner === owner && row.variant === "universal");
    for (const key of usesOwnUniversal ? [owner] : [inheritedOwner, owner]) {
      for (const row of rows) {
        if (row.owner === key && isCoverVariant(row.variant)) sources[row.variant] = row.url;
      }
    }
  }
  if (!source && !Object.keys(sources).length) return null;
  return new EncryptJWT({ source, owner, ...sources }).setProtectedHeader({ alg: "dir", enc: "A256GCM" })
    .setAudience("public-cover").setExpirationTime("1d").encrypt(coverKey());
}

export async function readProtectedCover(token: string, variant: CoverVariant = "desktop", requiredOwner?: string) {
  const { payload } = await jwtDecrypt(token, coverKey(), {
    audience: "public-cover", keyManagementAlgorithms: ["dir"], contentEncryptionAlgorithms: ["A256GCM"],
  });
  if (requiredOwner && payload.owner !== requiredOwner) return null;
  const asUrl = (value: unknown) => typeof value === "string" ? value : undefined;
  if (typeof payload.owner === "string" && payload.owner.startsWith("group:")) {
    const group = await prisma.mediaGroup.findUnique({ where: { id: payload.owner.slice(6) }, select: { visibility: true } });
    if (group?.visibility !== "public") return null;
  }
  return chooseCover({
    base: asUrl(payload.source), mobile: asUrl(payload.mobile),
    desktop: asUrl(payload.desktop), universal: asUrl(payload.universal),
  }, variant);
}
