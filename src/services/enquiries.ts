import { supabase } from "../lib/supabase";
import type { Enquiry, EnquiryStatus } from "../types/database";

export interface NewEnquiry {
  kind: "quote" | "contact";
  full_name: string;
  email: string;
  phone: string;
  service_slug: string | null;
  location: string | null;
  message: string;
  preferred_contact: string;
  attachment: File | null;
  turnstile_token: string;
  company_website: string;
}

export async function submitEnquiry(enquiry: NewEnquiry): Promise<void> {
  const body = new FormData();
  body.set("kind", enquiry.kind);
  body.set("full_name", enquiry.full_name);
  body.set("email", enquiry.email);
  body.set("phone", enquiry.phone);
  body.set("service_slug", enquiry.service_slug ?? "");
  body.set("location", enquiry.location ?? "");
  body.set("message", enquiry.message);
  body.set("preferred_contact", enquiry.preferred_contact);
  body.set("turnstile_token", enquiry.turnstile_token);
  body.set("company_website", enquiry.company_website);
  if (enquiry.attachment) body.set("attachment", enquiry.attachment);

  const response = await fetch("/api/enquiries", {
    method: "POST",
    body,
    headers: { accept: "application/json" },
  });
  const result = await response.json().catch(() => ({}));
  if (response.ok) return;

  if (typeof result.error === "string") throw new Error(result.error);
  if (response.status === 429) {
    throw new Error("Too many recent enquiries. Please wait before trying again.");
  }
  console.error("Enquiry submission failed", response.status);
  throw new Error("We could not send your enquiry. Please check your details and try again.");
}

export async function listEnquiries(): Promise<Enquiry[]> {
  const { data, error } = await supabase
    .from("enquiries")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) {
    console.error("Loading enquiries failed", error);
    throw new Error("We could not load enquiries right now.");
  }
  return data as Enquiry[];
}

export async function updateEnquiryStatus(id: string, status: EnquiryStatus): Promise<void> {
  const { error } = await supabase.from("enquiries").update({ status }).eq("id", id);
  if (error) {
    console.error("Updating enquiry status failed", error);
    throw new Error("The status could not be updated. Please try again.");
  }
}

export async function deleteEnquiry(id: string): Promise<void> {
  const { error } = await supabase.from("enquiries").delete().eq("id", id);
  if (error) {
    console.error("Deleting enquiry failed", error);
    throw new Error("The enquiry could not be deleted. Please try again.");
  }
}

export async function getAttachmentUrl(path: string): Promise<string> {
  const { data, error } = await supabase.storage.from("enquiry-attachments").createSignedUrl(path, 300);
  if (error || !data?.signedUrl) {
    console.error("Creating attachment link failed", error);
    throw new Error("The attachment could not be opened.");
  }
  return data.signedUrl;
}
