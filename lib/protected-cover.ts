import { createHash } from "node:crypto";
import { EncryptJWT, jwtDecrypt } from "jose";

function coverKey() {
  const secret = process.env.ADMIN_JWT_SECRET;
  if (!secret) throw new Error("Falta ADMIN_JWT_SECRET");
  return createHash("sha256").update("djez-public-cover-v1\0").update(secret).digest();
}

export async function protectedCover(source: string | null | undefined) {
  if (!source) return null;
  return new EncryptJWT({ source }).setProtectedHeader({ alg: "dir", enc: "A256GCM" })
    .setAudience("public-cover").setExpirationTime("1d").encrypt(coverKey());
}

export async function readProtectedCover(token: string) {
  const { payload } = await jwtDecrypt(token, coverKey(), {
    audience: "public-cover", keyManagementAlgorithms: ["dir"], contentEncryptionAlgorithms: ["A256GCM"],
  });
  return typeof payload.source === "string" ? payload.source : null;
}
