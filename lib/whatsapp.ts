export function whatsappHref(number: string | undefined) {
  const value = number?.trim().replace(/[\s()+-]/g, "");
  return value && /^[1-9]\d{6,14}$/.test(value) ? `https://wa.me/${value}` : undefined;
}
