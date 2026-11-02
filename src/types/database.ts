export type ServiceSlug =
  | "construction-renovation"
  | "procurement"
  | "cleaning"
  | "facility-maintenance"
  | "repairs-maintenance";

export type ProjectCategory = "construction" | "renovation" | "cleaning" | "maintenance" | "procurement";

export type EnquiryKind = "quote" | "contact";
export type PreferredContact = "phone" | "email" | "whatsapp";
export type EnquiryStatus = "new" | "in_progress" | "quoted" | "closed";

export interface Project {
  id: string;
  slug: string;
  title: string;
  category: ProjectCategory;
  location: string | null;
  completed_on: string | null;
  summary: string;
  description: string;
  cover_image_url: string | null;
  gallery_image_urls: string[];
  is_published: boolean;
  sort_order: number;
}

export interface Testimonial {
  id: string;
  author_name: string;
  author_role: string | null;
  company: string | null;
  quote: string;
  rating: number;
  is_published: boolean;
  sort_order: number;
}

export type SettingKey =
  | "company_name"
  | "address"
  | "phone"
  | "email"
  | "whatsapp"
  | "facebook"
  | "instagram"
  | "linkedin"
  | "map_url";

export type SiteSettings = Partial<Record<SettingKey, string>>;

export interface Enquiry {
  id: string;
  kind: EnquiryKind;
  full_name: string;
  email: string;
  phone: string;
  service_slug: ServiceSlug | null;
  location: string | null;
  message: string;
  preferred_contact: PreferredContact;
  attachment_path: string | null;
  status: EnquiryStatus;
  created_at: string;
}
