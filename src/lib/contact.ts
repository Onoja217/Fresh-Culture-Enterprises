export const GOOGLE_MAP_EMBED_PREFIX = "https://www.google.com/maps/embed";

export function telLink(phone: string) {
  return `tel:${phone.replace(/[^+\d]/g, "")}`;
}

export function mailLink(email: string) {
  return `mailto:${email}`;
}

export function normalizeWhatsAppNumber(number: string) {
  const trimmed = number.trim();
  const digits = trimmed.replace(/\D/g, "");
  if (digits.startsWith("0")) return `234${digits.slice(1)}`;
  return digits;
}

export function whatsappLink(number: string) {
  return `https://wa.me/${normalizeWhatsAppNumber(number)}`;
}
