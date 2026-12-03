import { BackLink } from "@/components/back-link";
import { confirmContactMessage } from "./actions";
import { getDictionary, type Locale } from "@/lib/i18n/dictionaries";
import { contactTokenHash, verifyContactToken } from "@/lib/contact-token";
import { prisma } from "@/lib/prisma";
import { SubmitButton } from "@/components/admin/submit-button";

function normalizeLocale(raw: string): Locale {
  return raw === "en" ? "en" : "es";
}

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false }, referrer: "no-referrer" as const };

export default async function ConfirmContactPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ token?: string | string[]; estado?: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = normalizeLocale(rawLocale);
  const dict = getDictionary(locale);
  const { token, estado } = await searchParams;
  const en = locale === "en";
  const valid = typeof token === "string" && await verifyContactToken(token);
  const claimed = valid && typeof token === "string" ? await prisma.contactConfirmation.findUnique({
    where: { tokenHash: contactTokenHash(token) }, select: { tokenHash: true },
  }).catch(() => undefined) : null;
  const ready = valid && claimed === null && typeof token === "string";
  const sent = estado === "enviado";
  const used = estado === "usado" || Boolean(claimed);

  return (
    <div className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-6 py-16 text-center">
      {sent ? (
        <>
          <h1 className="font-display text-3xl">
            {locale === "en" ? "Message sent ✓" : "Mensaje enviado ✓"}
          </h1>
          <p className="mt-3 text-[var(--ink-muted)]">
            {locale === "en"
              ? "Thanks for confirming — your message is on its way to DJEZSHADOW."
              : "Gracias por confirmar — tu mensaje ya le llegó a DJEZSHADOW."}
          </p>
        </>
      ) : ready ? (
        <>
          <h1 className="font-display text-3xl">{en ? "Confirm your message" : "Confirmá tu mensaje"}</h1>
          <p className="mt-3 text-[var(--ink-muted)]">{en ? "This link expires 10 minutes after it was created." : "Este enlace vence a los 10 minutos de haberse creado."}</p>
          {estado === "error" && <p role="alert" className="mt-3">{en ? "The message could not be sent. Try again before the link expires." : "No se pudo enviar. Volvé a intentar antes de que venza el enlace."}</p>}
          <form action={confirmContactMessage.bind(null, token, locale)} className="mt-4 w-full max-w-xs">
            <SubmitButton pendingText={en ? "Confirming…" : "Confirmando…"}>
              {en ? "Confirm and send" : "Confirmar y enviar"}
            </SubmitButton>
          </form>
        </>
      ) : (
        <>
          <h1 className="font-display text-3xl">
            {used ? (en ? "Link already used" : "Enlace ya utilizado")
              : valid ? (en ? "Confirmation temporarily unavailable" : "Confirmación temporalmente no disponible")
              : (en ? "Link expired or invalid" : "Enlace vencido o inválido")}
          </h1>
          <p className="mt-3 text-[var(--ink-muted)]">{used ? (en ? "This link can only be used once." : "Este enlace se puede usar una sola vez.")
            : valid ? (en ? "Reload to try again." : "Recargá la página para volver a intentar.")
            : (en ? "Send a new message from the contact form." : "Enviá un mensaje nuevo desde el formulario de contacto.")}</p>
        </>
      )}
      <div className="mt-4"><BackLink href={`/${locale}/contacto`}>{dict.nav.contact}</BackLink></div>
    </div>
  );
}
