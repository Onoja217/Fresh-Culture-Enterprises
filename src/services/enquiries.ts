import { supabase } from "../lib/supabase";
import type { Enquiry, EnquiryStatus } from "../types/database";
import { ALLOWED_ATTACHMENT_TYPES, MAX_ATTACHMENT_BYTES } from "../lib/validation";

export interface NewEnquiry {
  kind: "quote" | "contact";
  full_name: string;
  email: string;
  phone: string;
  service_slug: string | null;
  location: string | null;
  message: string;
  preferred_contact: string;
  attachment_path: string | null;
}

const ATTACHMENT_EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

export async function uploadEnquiryAttachment(file: File): Promise<string> {
  if (!ALLOWED_ATTACHMENT_TYPES.includes(file.type) || file.size > MAX_ATTACHMENT_BYTES) {
    throw new Error("The attachment is not an accepted file type or size.");
  }
  const path = `${crypto.randomUUID()}.${ATTACHMENT_EXTENSIONS[file.type]}`;
  const { error } = await supabase.storage.from("enquiry-attachments").upload(path, file, {
    contentType: file.type,
    upsert: false,
  });
  if (error) {
    console.error("Attachment upload failed", error);
    throw new Error("We could not upload your attachment. Please try again or send it by email.");
  }
  return path;
}

export async function submitEnquiry(enquiry: NewEnquiry): Promise<void> {
  const { error } = await supabase.from("enquiries").insert({ ...enquiry, status: "new" });
  if (!error) return;
  console.error("Enquiry submission failed", error);
  if (error.code === "P0001") {
    throw new Error("You have sent several enquiries recently. Please wait a while before sending another.");
  }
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
