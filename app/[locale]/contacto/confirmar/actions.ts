"use server";

import { sendEmail } from "@/lib/resend";
import { getSiteSettings } from "@/lib/site-settings";
import { contactTokenHash, verifyContactToken } from "@/lib/contact-token";
import { newContactNotificationHtml } from "@/lib/email-templates";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";

type ConfirmState = "enviado" | "usado" | "vencido" | "error";

export async function confirmContactMessage(token: string, language: string) {
  const result = await confirmOnce(token);
  const locale = language === "en" ? "en" : "es";
  const params = new URLSearchParams({ estado: result });
  if (result === "error") params.set("token", token);
  redirect(`/${locale}/contacto/confirmar?${params}`);
}

async function confirmOnce(token: string): Promise<ConfirmState> {
  const data = await verifyContactToken(token);
  if (!data) return "vencido";

  let to = process.env.CONTACT_EMAIL_TO || "";
  try {
    const settings = await getSiteSettings();
    if (settings.contactEmail) to = settings.contactEmail;
  } catch {
    // seguimos con el .env si la DB no está disponible
  }
  if (!to || !process.env.RESEND_API_KEY) return "error";

  const tokenHash = contactTokenHash(token);
  try {
    const now = new Date();
    await prisma.contactConfirmation.deleteMany({ where: { expiresAt: { lte: now } } });
    if (data.expiresAt.getTime() <= Date.now()) return "vencido";
    const claim = await prisma.contactConfirmation.createMany({
      data: { tokenHash, expiresAt: data.expiresAt }, skipDuplicates: true,
    });
    if (!claim.count) return "usado";
  } catch (error) {
    console.error("No se pudo registrar la confirmación de contacto", error);
    return "error";
  }

  const result = await sendEmail({
    to,
    subject: `Nuevo contacto de ${data.name} — DJEZSHADOW (confirmado)`,
    text: `De: ${data.name} <${data.email}>\n(mail confirmado por la persona que escribió)\n\n${data.message}`,
    // El aviso te llega siempre en español (es tu propia bandeja, no la
    // de quien escribió) — no depende del idioma en el que la otra
    // persona vio el sitio.
    html: newContactNotificationHtml({ name: data.name, email: data.email, message: data.message, locale: "es" }),
    replyTo: data.email,
    idempotencyKey: `contact-confirmation/${tokenHash}`,
  });

  if (!result.ok) {
    await prisma.contactConfirmation.deleteMany({ where: { tokenHash } }).catch((error) => {
      console.error("No se pudo liberar la confirmación de contacto para reintentar", error);
    });
    return "error";
  }
  return "enviado";
}
