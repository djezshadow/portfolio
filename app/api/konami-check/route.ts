import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { prisma } from "@/lib/prisma";
import { isAdmin } from "@/lib/private-albums";

export const dynamic = "force-dynamic";

function getClientIp(req: Request): string {
  // Vercel pone la IP real acá — puede venir una lista separada por
  // comas (proxies encadenados), la primera es la del visitante.
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return req.headers.get("x-real-ip") || "unknown";
}

/**
 * Pedido: "el logro me gustaría que por IP solo salga una vez". Guarda
 * un hash de la IP (no la IP en texto plano) la primera vez que alguien
 * completa el código Konami; si ya existe, no vuelve a mostrarse desde
 * esa IP, sin importar si cambia de navegador o borra cookies.
 */
export async function POST(req: Request) {
  const ip = getClientIp(req);
  const ipHash = crypto.createHash("sha256").update(ip).digest("hex");

  const [unlock, settings] = await Promise.all([
    isAdmin().then((admin) => admin ? null : prisma.konamiUnlock.createMany({ data: { ipHash }, skipDuplicates: true })).catch((err) => {
      console.error("Error en /api/konami-check:", err);
      return null;
    }),
    prisma.siteSettings.findUnique({
      where: { id: "default" },
      select: { konamiMessage: true, konamiMessageEn: true, konamiSoundUrl: true },
    }).catch(() => null),
  ]);
  if (unlock?.count === 0) {
    return NextResponse.json({ alreadySeen: true }, { headers: { "Cache-Control": "no-store" } });
  }
  return NextResponse.json(
    {
      alreadySeen: false,
      message: settings?.konamiMessage,
      messageEn: settings?.konamiMessageEn,
      soundUrl: settings?.konamiSoundUrl,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
