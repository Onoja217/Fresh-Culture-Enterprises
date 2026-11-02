import type { EnquiryStatus } from "../../types/database";

export const ENQUIRY_STATUS_OPTIONS: { value: EnquiryStatus; label: string; className: string }[] = [
  { value: "new", label: "New", className: "bg-accent-50 text-accent-800 ring-accent-300" },
  { value: "in_progress", label: "In progress", className: "bg-primary-50 text-primary-700 ring-primary-200" },
  { value: "quoted", label: "Quoted", className: "bg-secondary-50 text-secondary-700 ring-secondary-200" },
  { value: "closed", label: "Closed", className: "bg-neutral-100 text-neutral-700 ring-neutral-300" },
];

export function formatDateTime(value: string): string {
  return new Date(value).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });
}
