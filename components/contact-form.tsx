"use client";

import { useActionState, useEffect, useState } from "react";
import { sendContactMessage, type ContactState } from "@/app/[locale]/contacto/actions";
const instagramHandle = process.env.NEXT_PUBLIC_INSTAGRAM_HANDLE || "djezshadow";

type Dict = {
  contact: {
    name: string;
    email: string;
    message: string;
    send: string;
    sending: string;
    whatsapp: string;
    instagram: string;
    success: string;
    confirmNotice: string;
  };
};

export function ContactForm({ dict, locale, whatsapp }: { dict: Dict; locale: string; whatsapp?: string }) {
  const [state, formAction, pending] = useActionState<ContactState, FormData>(
    sendContactMessage,
    null
  );
  const retryAt = state?.retryAt;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!retryAt) return;
    const update = () => setNow(Date.now());
    update();
    const interval = window.setInterval(() => {
      update();
      if (Date.now() >= retryAt) window.clearInterval(interval);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [retryAt]);
  const seconds = retryAt ? Math.max(0, Math.ceil((retryAt - now) / 1000)) : 0;
  const countdown = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

  return (
    <div className="space-y-8">
      <p className="rounded-xl bg-black/5 px-4 py-3 text-xs text-[var(--ink-muted)]">
        {dict.contact.confirmNotice}
      </p>
      <form action={formAction} className="glass space-y-4 rounded-2xl p-6">
        <input type="hidden" name="locale" value={locale} />
        <div>
          <label className="mb-1 block font-mono text-[11px] text-[var(--ink-muted)]">{dict.contact.name}</label>
          <input
            name="name"
            required
            className="w-full rounded-lg border border-[var(--glass-border)] bg-transparent px-3 py-2"
          />
        </div>
        <div>
          <label className="mb-1 block font-mono text-[11px] text-[var(--ink-muted)]">{dict.contact.email}</label>
          <input
            type="email"
            name="email"
            required
            className="w-full rounded-lg border border-[var(--glass-border)] bg-transparent px-3 py-2"
          />
        </div>
        <div>
          <label className="mb-1 block font-mono text-[11px] text-[var(--ink-muted)]">{dict.contact.message}</label>
          <textarea
            name="message"
            rows={4}
            required
            className="w-full rounded-lg border border-[var(--glass-border)] bg-transparent px-3 py-2"
          />
        </div>

        {state?.error && <p className="text-sm text-[var(--accent-contrast)]">{state.error}</p>}
        {state?.ok && <p className="text-sm text-accent">{dict.contact.success}</p>}
        {seconds > 0 && <p id="contact-cooldown" className="text-sm">
          {locale === "en" ? "You can send another message in " : "Podés enviar otro mensaje en "}
          <strong role="timer" className="tabular-nums">{countdown}</strong>.
        </p>}

        <button
          type="submit"
          disabled={pending || seconds > 0}
          aria-describedby={seconds > 0 ? "contact-cooldown" : undefined}
          data-cursor="magnetic"
          className="w-full rounded-full bg-[var(--accent)] py-3 font-mono text-sm text-[var(--bg)] disabled:opacity-50"
        >
          {pending ? dict.contact.sending : dict.contact.send}
        </button>
      </form>

      {whatsapp && (
        <a
          href={whatsapp}
          target="_blank"
          rel="noopener noreferrer"
          data-cursor="magnetic"
          className="glass block rounded-2xl px-6 py-4 text-center font-mono text-sm"
        >
          {dict.contact.whatsapp}
        </a>
      )}

      <a
        href={`https://instagram.com/${instagramHandle}`}
        target="_blank"
        rel="noopener noreferrer"
        data-cursor="magnetic"
        className="glass block rounded-2xl px-6 py-4 text-center font-mono text-sm"
      >
        {dict.contact.instagram}
      </a>
    </div>
  );
}
