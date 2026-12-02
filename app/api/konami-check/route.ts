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
  const photo = new URL(req.url).searchParams.get("recorrido") === "fotos";
  const ipHash = crypto.createHash("sha256").update(photo ? `fotos:${ip}` : ip).digest("hex");
  const settings = await prisma.siteSettings.findUnique({
    where: { id: "default" },
    select: { konamiMessage: true, konamiMessageEn: true, konamiSoundUrl: true, photoKonamiEnabled: true,
      photoKonamiMessage: true, photoKonamiMessageEn: true, photoKonamiSoundUrl: true },
  }).catch(() => null);
  if (photo && settings?.photoKonamiEnabled === false) {
    return NextResponse.json({ disabled: true }, { status: 404, headers: { "Cache-Control": "no-store" } });
  }

  const unlock = await isAdmin().then((admin) => admin ? null : prisma.konamiUnlock.createMany({ data: { ipHash }, skipDuplicates: true })).catch((err) => {
      console.error("Error en /api/konami-check:", err);
      return null;
  });
  if (unlock?.count === 0) {
    return NextResponse.json({ alreadySeen: true }, { headers: { "Cache-Control": "no-store" } });
  }
  return NextResponse.json(
    {
      alreadySeen: false,
      message: photo ? settings?.photoKonamiMessage : settings?.konamiMessage,
      messageEn: photo ? settings?.photoKonamiMessageEn : settings?.konamiMessageEn,
      soundUrl: photo ? settings?.photoKonamiSoundUrl : settings?.konamiSoundUrl,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
