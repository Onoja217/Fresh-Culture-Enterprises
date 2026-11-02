import type { PreferredContact, ServiceSlug } from "../types/database";

export interface EnquiryFormValues {
  full_name: string;
  email: string;
  phone: string;
  service_slug: string;
  location: string;
  message: string;
  preferred_contact: string;
}

export type EnquiryFormErrors = Partial<Record<keyof EnquiryFormValues | "attachment" | "consent", string>>;

export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;
export const ALLOWED_ATTACHMENT_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"];

const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const PHONE_PATTERN = /^[0-9+()\-\s]+$/;

export const SERVICE_OPTIONS: { value: ServiceSlug; label: string }[] = [
  { value: "construction-renovation", label: "Construction & Renovation" },
  { value: "procurement", label: "Procurement & Supplies" },
  { value: "cleaning", label: "Cleaning Services" },
  { value: "facility-maintenance", label: "Facility & Property Maintenance" },
  { value: "repairs-maintenance", label: "Repairs & General Maintenance" },
];

export const CONTACT_METHOD_OPTIONS: { value: PreferredContact; label: string }[] = [
  { value: "phone", label: "Phone call" },
  { value: "email", label: "Email" },
  { value: "whatsapp", label: "WhatsApp" },
];

export function validateEnquiry(
  values: EnquiryFormValues,
  options: { requireService: boolean; attachment: File | null; consent: boolean },
): EnquiryFormErrors {
  const errors: EnquiryFormErrors = {};
  const name = values.full_name.trim();
  const email = values.email.trim();
  const phone = values.phone.trim();
  const message = values.message.trim();
  const location = values.location.trim();

  if (name.length < 2) errors.full_name = "Please enter your full name (at least 2 characters).";
  else if (name.length > 120) errors.full_name = "Your name must be 120 characters or fewer.";

  if (!EMAIL_PATTERN.test(email)) errors.email = "Please enter a valid email address.";
  else if (email.length > 254) errors.email = "Your email address is too long.";

  if (phone.length < 6 || phone.length > 30 || !PHONE_PATTERN.test(phone)) {
    errors.phone = "Please enter a valid phone number (numbers, spaces, + and brackets only).";
  }

  if (options.requireService) {
    if (!SERVICE_OPTIONS.some((option) => option.value === values.service_slug)) {
      errors.service_slug = "Please choose the service you need.";
    }
    if (location.length < 2) errors.location = "Please tell us where the project is located.";
    else if (location.length > 200) errors.location = "Location must be 200 characters or fewer.";
  }

  if (!CONTACT_METHOD_OPTIONS.some((option) => option.value === values.preferred_contact)) {
    errors.preferred_contact = "Please choose how you would like us to contact you.";
  }

  if (message.length < 10) errors.message = "Please give us a few more details (at least 10 characters).";
  else if (message.length > 3000) errors.message = "Your message must be 3000 characters or fewer.";

  if (!options.consent) errors.consent = "Please confirm you are happy for us to contact you about your enquiry.";

  if (options.attachment) {
    if (!ALLOWED_ATTACHMENT_TYPES.includes(options.attachment.type)) {
      errors.attachment = "Attachments must be a JPG, PNG, WebP image or a PDF.";
    } else if (options.attachment.size > MAX_ATTACHMENT_BYTES) {
      errors.attachment = "Attachments must be 10 MB or smaller.";
    }
  }

  return errors;
}
