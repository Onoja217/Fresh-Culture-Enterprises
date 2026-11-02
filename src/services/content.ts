import { supabase } from "../lib/supabase";
import type { SettingKey, SiteSettings, Testimonial } from "../types/database";

const TESTIMONIAL_COLUMNS = "id, author_name, author_role, company, quote, rating, is_published, sort_order";

export interface TestimonialInput {
  author_name: string;
  author_role: string | null;
  company: string | null;
  quote: string;
  rating: number;
  is_published: boolean;
  sort_order: number;
}

export async function listPublishedTestimonials(): Promise<Testimonial[]> {
  const { data, error } = await supabase
    .from("testimonials")
    .select(TESTIMONIAL_COLUMNS)
    .eq("is_published", true)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: false });
  if (error) {
    console.error("Loading testimonials failed", error);
    throw new Error("We could not load testimonials right now.");
  }
  return data as Testimonial[];
}

export async function listAllTestimonials(): Promise<Testimonial[]> {
  const { data, error } = await supabase
    .from("testimonials")
    .select(TESTIMONIAL_COLUMNS)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: false });
  if (error) {
    console.error("Loading testimonials failed", error);
    throw new Error("We could not load the testimonial list.");
  }
  return data as Testimonial[];
}

export async function saveTestimonial(id: string | null, input: TestimonialInput): Promise<void> {
  const request = id
    ? supabase.from("testimonials").update(input).eq("id", id)
    : supabase.from("testimonials").insert(input);
  const { error } = await request;
  if (error) {
    console.error("Saving testimonial failed", error);
    throw new Error("The testimonial could not be saved.");
  }
}

export async function deleteTestimonial(id: string): Promise<void> {
  const { error } = await supabase.from("testimonials").delete().eq("id", id);
  if (error) {
    console.error("Deleting testimonial failed", error);
    throw new Error("The testimonial could not be deleted.");
  }
}

export async function fetchSiteSettings(): Promise<SiteSettings> {
  const { data, error } = await supabase.from("site_settings").select("key, value");
  if (error) {
    console.error("Loading site settings failed", error);
    throw new Error("We could not load the contact details.");
  }
  const settings: SiteSettings = {};
  for (const row of (data ?? []) as { key: SettingKey; value: string }[]) {
    settings[row.key] = row.value;
  }
  return settings;
}

export async function saveSiteSettings(values: Record<SettingKey, string>): Promise<void> {
  const rows = (Object.keys(values) as SettingKey[]).map((key) => ({
    key,
    value: values[key].trim(),
    updated_at: new Date().toISOString(),
  }));
  const { error } = await supabase.from("site_settings").upsert(rows, { onConflict: "key" });
  if (error) {
    console.error("Saving site settings failed", error);
    throw new Error("The company details could not be saved.");
  }
}
