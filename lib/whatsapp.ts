export function normalizeWhatsAppNumber(number: string | null | undefined) {
  const value = number?.trim().replace(/[\s()+-]/g, "");
  return value && /^[1-9]\d{6,14}$/.test(value) ? value : undefined;
}

export function whatsappHref(number: string | null | undefined) {
  const value = normalizeWhatsAppNumber(number);
  return value ? `https://wa.me/${value}` : undefined;
}
