export const GOOGLE_MAP_EMBED_PREFIX = "https://www.google.com/maps/embed";

export const DEFAULT_CONTACT_DETAILS = {
  phone: "08072164133",
  email: "freshcultureenterprises@gmail.com",
  whatsapp: "08072164133",
} as const;

export function telLink(phone: string) {
  return `tel:${phone.replace(/[^+\d]/g, "")}`;
}

export function mailLink(email: string) {
  return `mailto:${email}`;
}

export function whatsappLink(number: string) {
  const digits = number.replace(/\D/g, "");
  const internationalNumber = digits.startsWith("0") ? `234${digits.slice(1)}` : digits;
  return `https://wa.me/${internationalNumber}`;
}
