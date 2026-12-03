import { SignJWT, jwtVerify } from "jose";
import { createHash, randomUUID } from "node:crypto";

const alg = "HS256";
const audience = "contact-confirmation-v2";
export const CONTACT_CONFIRMATION_MINUTES = 10;

export function contactTokenHash(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function getSecret() {
  // Reusa el mismo secreto de las sesiones de admin — acá no protege una
  // cuenta, solo evita que alguien arme un link de confirmación con datos
  // inventados (nombre/mail/mensaje falsos).
  const secret = process.env.ADMIN_JWT_SECRET;
  if (!secret) throw new Error("Falta ADMIN_JWT_SECRET en .env");
  return new TextEncoder().encode(secret);
}

export type PendingContactMessage = {
  name: string;
  email: string;
  message: string;
};

/**
 * Token que viaja en el link de confirmación del mail (estilo
 * WeTransfer: "confirmá que sos vos antes de que el mensaje llegue").
 * Cada mensaje tiene su propio enlace y vence a los 10 minutos.
 */
export async function createContactToken(data: PendingContactMessage): Promise<string> {
  return new SignJWT(data)
    .setProtectedHeader({ alg })
    .setIssuedAt()
    .setAudience(audience)
    .setJti(randomUUID())
    .setExpirationTime(`${CONTACT_CONFIRMATION_MINUTES}m`)
    .sign(getSecret());
}

export async function verifyContactToken(token: string): Promise<(PendingContactMessage & { expiresAt: Date }) | null> {
  try {
    const { payload } = await jwtVerify(token, getSecret(), { audience, algorithms: [alg], requiredClaims: ["exp", "iat", "jti"], maxTokenAge: `${CONTACT_CONFIRMATION_MINUTES}m` });
    if (
      typeof payload.name === "string" &&
      typeof payload.email === "string" &&
      typeof payload.message === "string" &&
      typeof payload.exp === "number"
    ) {
      return { name: payload.name, email: payload.email, message: payload.message, expiresAt: new Date(payload.exp * 1000) };
    }
    return null;
  } catch {
    return null;
  }
}
