export const GOOGLE_MAP_EMBED_PREFIX = "https://www.google.com/maps/embed";

export function telLink(phone: string) {
  return `tel:${phone.replace(/[^+\d]/g, "")}`;
}

export function mailLink(email: string) {
  return `mailto:${email}`;
}

export function whatsappLink(number: string) {
  return `https://wa.me/${number.replace(/\D/g, "")}`;
}
