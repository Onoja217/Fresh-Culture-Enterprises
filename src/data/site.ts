import type { LucideIcon } from "lucide-react";
import {
  BadgeCheck,
  Briefcase,
  CalendarCheck,
  ClipboardList,
  HardHat,
  HeartHandshake,
  KeyRound,
  MessageSquareText,
  Scale,
  Settings,
  FileText,
} from "lucide-react";

const configuredSiteUrl = import.meta.env.VITE_SITE_URL?.trim();
export const SITE_URL = (configuredSiteUrl || (typeof window !== "undefined" ? window.location.origin : "")).replace(/\\/+$/, "");
export const COMPANY_NAME = "Fresh Culture Enterprises";

export const NAV_LINKS = [
  { label: "Home", to: "/" },
  { label: "About Us", to: "/about" },
  { label: "Our Services", to: "/services" },
  { label: "Projects", to: "/projects" },
  { label: "Procurement", to: "/services/procurement" },
  { label: "Contact Us", to: "/contact" },
];

export const MISSION_VALUES = [
  { title: "Mission", text: "To deliver dependable construction, supply, cleaning and maintenance solutions that help people and organisations run well in the spaces they depend on." },
  { title: "Quality", text: "Workmanship we are proud to put our name to, checked at every stage." },
  { title: "Integrity", text: "Clear quotations, honest timelines and no surprises on the invoice." },
  { title: "Safety", text: "Safe working practices for our teams, your staff, and your visitors." },
];

export interface ReasonItem {
  title: string;
  text: string;
  icon: LucideIcon;
}

export const WHY_CHOOSE_US: ReasonItem[] = [
  { title: "Quality Workmanship", text: "Careful, detailed work finished to a standard that lasts.", icon: BadgeCheck },
  { title: "Professional Service Delivery", text: "Respectful, punctual teams who treat your property as their own.", icon: Briefcase },
  { title: "Reliable Project Coordination", text: "One point of contact to keep trades, suppliers and schedules aligned.", icon: CalendarCheck },
  { title: "Safety-Conscious Operations", text: "Site safety planned from the start, not added at the end.", icon: HardHat },
  { title: "Customer-Focused Solutions", text: "We scope the work around your needs, budget and daily routine.", icon: HeartHandshake },
  { title: "Competitive and Transparent Quotations", text: "Itemised quotes that explain what is included before work begins.", icon: Scale },
];

export const PROCESS_STEPS: ReasonItem[] = [
  { title: "Initial Enquiry", text: "Tell us what you need using the quote form, by phone, or on WhatsApp.", icon: MessageSquareText },
  { title: "Consultation and Assessment", text: "We discuss your requirements and assess the site or the items involved.", icon: ClipboardList },
  { title: "Quotation and Planning", text: "You receive a clear quotation and an agreed plan with timings.", icon: FileText },
  { title: "Service Execution", text: "Our team carries out the work, keeping you updated throughout.", icon: Settings },
  { title: "Final Inspection and Handover", text: "We check the work together with you and hand everything over.", icon: KeyRound },
];

export const FAQS = [
  {
    question: "What services does Fresh Culture Enterprises provide?",
    answer:
      "We offer construction and renovation, procurement and supplies, cleaning services, facility and property maintenance, and repairs and general maintenance.",
  },
  {
    question: "Do you handle residential and commercial projects?",
    answer:
      "Yes. We work with homeowners, property owners, businesses and institutions, and tailor each service to the type of property and its needs.",
  },
  {
    question: "Can I request multiple services?",
    answer:
      "Yes. Many clients combine services, for example renovation followed by cleaning and maintenance. Mention all the services you need in your quote request and we will plan them together.",
  },
  {
    question: "How do I obtain a quotation?",
    answer:
      "Complete the Request a Quote form with your details, the service you need and a description of the work. You can attach photos or documents to help us understand the job. We will then arrange a consultation if needed.",
  },
  {
    question: "Do you provide procurement and bulk supplies?",
    answer:
      "Yes. We source general supplies, building materials, equipment and tools, including bulk orders, and coordinate delivery to your location.",
  },
  {
    question: "How can I schedule cleaning or maintenance?",
    answer:
      "Send a request through the quote form or contact us directly. We will agree the scope and a schedule that suits your premises, including recurring visits where needed.",
  },
  {
    question: "How do I contact the company?",
    answer:
      "Use the contact form on this website, or reach us by phone, email or WhatsApp using the details shown on the Contact Us page.",
  },
];
