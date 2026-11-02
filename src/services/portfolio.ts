import { supabase } from "../lib/supabase";
import type { Project, ProjectCategory } from "../types/database";

const PROJECT_COLUMNS =
  "id, slug, title, category, location, completed_on, summary, description, cover_image_url, gallery_image_urls, is_published, sort_order";

export interface ProjectInput {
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

export async function listPublishedProjects(): Promise<Project[]> {
  const { data, error } = await supabase
    .from("projects")
    .select(PROJECT_COLUMNS)
    .eq("is_published", true)
    .order("sort_order", { ascending: true })
    .order("completed_on", { ascending: false, nullsFirst: false });
  if (error) {
    console.error("Loading projects failed", error);
    throw new Error("We could not load our projects right now.");
  }
  return data as Project[];
}

export async function getPublishedProject(slug: string): Promise<Project | null> {
  const { data, error } = await supabase
    .from("projects")
    .select(PROJECT_COLUMNS)
    .eq("slug", slug)
    .eq("is_published", true)
    .maybeSingle();
  if (error) {
    console.error("Loading project failed", error);
    throw new Error("We could not load this project right now.");
  }
  return data as Project | null;
}

export async function listAllProjects(): Promise<Project[]> {
  const { data, error } = await supabase
    .from("projects")
    .select(PROJECT_COLUMNS)
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: false });
  if (error) {
    console.error("Loading projects failed", error);
    throw new Error("We could not load the project list.");
  }
  return data as Project[];
}

export async function saveProject(id: string | null, input: ProjectInput): Promise<void> {
  const request = id
    ? supabase.from("projects").update({ ...input, updated_at: new Date().toISOString() }).eq("id", id)
    : supabase.from("projects").insert(input);
  const { error } = await request;
  if (error) {
    console.error("Saving project failed", error);
    throw new Error(
      error.code === "23505" ? "A project with this web address already exists." : "The project could not be saved.",
    );
  }
}

export async function deleteProject(id: string): Promise<void> {
  const { error } = await supabase.from("projects").delete().eq("id", id);
  if (error) {
    console.error("Deleting project failed", error);
    throw new Error("The project could not be deleted.");
  }
}

export async function uploadProjectImage(file: File, slug: string): Promise<string> {
  const extension = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
  const path = `${slug}/${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage.from("project-images").upload(path, file, {
    contentType: file.type,
    upsert: false,
  });
  if (error) {
    console.error("Project image upload failed", error);
    throw new Error("The image could not be uploaded. Use a JPG, PNG or WebP file under 5 MB.");
  }
  return supabase.storage.from("project-images").getPublicUrl(path).data.publicUrl;
}
