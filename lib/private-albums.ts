import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { verifySessionToken, SESSION_COOKIE_NAME } from "@/lib/auth";

export async function isAdmin() {
  const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
  return token ? verifySessionToken(token) : false;
}

function albumKey() {
  const secret = process.env.ADMIN_JWT_SECRET;
  if (!secret) throw new Error("Falta ADMIN_JWT_SECRET");
  return new TextEncoder().encode(secret);
}

export async function grantAlbum(id: string, accessVersion: string, moderatorSession?: string) {
  const token = await new SignJWT({ accessVersion, ...(moderatorSession ? { moderatorSession } : {}) }).setProtectedHeader({ alg: "HS256" })
    .setAudience(moderatorSession ? "moderator-album" : "private-album").setSubject(id).setExpirationTime("8h").sign(albumKey());
  (await cookies()).set(moderatorSession ? `djz_mod_album_${id}` : `djz_album_${id}`, token, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: moderatorSession ? "/moderator" : "/", maxAge: 28800,
  });
  return token;
}

export async function canViewAlbum(id: string, accessVersion: string, viewerToken?: string) {
  return await isAdmin() || hasAlbumGrant(id, accessVersion, viewerToken);
}

export async function hasAlbumGrant(id: string, accessVersion: string, viewerToken?: string, moderatorSession?: string) {
  const token = viewerToken ?? (await cookies()).get(moderatorSession ? `djz_mod_album_${id}` : `djz_album_${id}`)?.value;
  if (!token) return false;
  try {
    const { payload } = await jwtVerify(token, albumKey(), {
      algorithms: ["HS256"], audience: moderatorSession ? "moderator-album" : "private-album", subject: id,
    });
    return payload.accessVersion === accessVersion && (!moderatorSession || payload.moderatorSession === moderatorSession);
  } catch {
    return false;
  }
}
