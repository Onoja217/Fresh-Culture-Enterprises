import { useState, type ChangeEvent, type FormEvent } from "react";
import { ImagePlus, Loader as Loader2, X } from "lucide-react";
import Modal from "./Modal";
import FormField from "../forms/FormField";
import { PROJECT_CATEGORY_CARDS } from "../../data/projectCategories";
import { saveProject, uploadProjectImage, type ProjectInput } from "../../services/portfolio";
import type { Project, ProjectCategory } from "../../types/database";

const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

interface FormValues {
  title: string;
  slug: string;
  category: ProjectCategory;
  location: string;
  completed_on: string;
  summary: string;
  description: string;
  sort_order: string;
  is_published: boolean;
}

interface ProjectFormProps {
  project: Project | null;
  onClose: () => void;
  onSaved: () => void;
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
}

export default function ProjectForm({ project, onClose, onSaved }: ProjectFormProps) {
  const [values, setValues] = useState<FormValues>({
    title: project?.title ?? "",
    slug: project?.slug ?? "",
    category: project?.category ?? "construction",
    location: project?.location ?? "",
    completed_on: project?.completed_on ?? "",
    summary: project?.summary ?? "",
    description: project?.description ?? "",
    sort_order: String(project?.sort_order ?? 0),
    is_published: project?.is_published ?? false,
  });
  const [coverUrl, setCoverUrl] = useState<string | null>(project?.cover_image_url ?? null);
  const [galleryUrls, setGalleryUrls] = useState<string[]>(project?.gallery_image_urls ?? []);
  const [uploading, setUploading] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<keyof FormValues | "image", string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const update = <K extends keyof FormValues>(key: K, value: FormValues[K]) => {
    setValues((previous) => ({ ...previous, [key]: value }));
  };

  const handleTitleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const title = event.target.value;
    setValues((previous) => ({
      ...previous,
      title,
      slug: project ? previous.slug : slugify(title),
    }));
  };

  const uploadFiles = async (files: FileList | null, onUploaded: (url: string) => void) => {
    if (!files || files.length === 0) return;
    if (!values.slug || !SLUG_PATTERN.test(values.slug)) {
      setErrors((previous) => ({ ...previous, slug: "Enter a web address (slug) before uploading images." }));
      return;
    }
    setUploading(true);
    setFormError(null);
    try {
      for (const file of Array.from(files)) {
        if (!IMAGE_TYPES.includes(file.type) || file.size > MAX_IMAGE_BYTES) {
          setErrors((previous) => ({ ...previous, image: "Images must be JPG, PNG or WebP files under 5 MB." }));
          continue;
        }
        const url = await uploadProjectImage(file, values.slug);
        onUploaded(url);
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "The image could not be uploaded.");
    } finally {
      setUploading(false);
    }
  };

  const validate = (): Partial<Record<keyof FormValues | "image", string>> => {
    const next: Partial<Record<keyof FormValues | "image", string>> = {};
    if (values.title.trim().length < 3) next.title = "Enter a project title (at least 3 characters).";
    if (!SLUG_PATTERN.test(values.slug)) next.slug = "Use lowercase letters, numbers and single hyphens only.";
    if (values.summary.trim().length < 10) next.summary = "Write a short summary (at least 10 characters).";
    else if (values.summary.trim().length > 300) next.summary = "Keep the summary to 300 characters or fewer.";
    if (values.description.length > 5000) next.description = "The description must be 5000 characters or fewer.";
    const sort = Number(values.sort_order);
    if (!Number.isInteger(sort) || sort < -1000 || sort > 1000) next.sort_order = "Enter a whole number between -1000 and 1000.";
    return next;
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (uploading || saving) return;
    const validation = validate();
    setErrors(validation);
    setFormError(null);
    if (Object.keys(validation).length > 0) return;

    const input: ProjectInput = {
      slug: values.slug,
      title: values.title.trim(),
      category: values.category,
      location: values.location.trim() || null,
      completed_on: values.completed_on || null,
      summary: values.summary.trim(),
      description: values.description.trim(),
      cover_image_url: coverUrl,
      gallery_image_urls: galleryUrls,
      is_published: values.is_published,
      sort_order: Number(values.sort_order),
    };

    setSaving(true);
    try {
      await saveProject(project?.id ?? null, input);
      onSaved();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "The project could not be saved.");
    } finally {
      setSaving(false);
    }
  };

  const inputClass = (error?: string) => `input ${error ? "border-error-500" : ""}`;

  return (
    <Modal title={project ? "Edit project" : "New project"} onClose={onClose} wide>
      <form onSubmit={handleSubmit} noValidate className="space-y-6">
        {formError && (
          <div role="alert" className="rounded-md bg-error-50 px-4 py-3 text-sm font-medium text-error-700">
            {formError}
          </div>
        )}

        <div className="grid gap-6 sm:grid-cols-2">
          <FormField id="project-title" label="Project title *" error={errors.title}>
            <input id="project-title" className={inputClass(errors.title)} value={values.title} onChange={handleTitleChange} />
          </FormField>
          <FormField id="project-slug" label="Web address (slug) *" error={errors.slug} hint="Used in the project link">
            <input
              id="project-slug"
              className={inputClass(errors.slug)}
              value={values.slug}
              onChange={(event) => update("slug", slugify(event.target.value))}
            />
          </FormField>
          <FormField id="project-category" label="Category *">
            <select
              id="project-category"
              className="input"
              value={values.category}
              onChange={(event) => update("category", event.target.value as ProjectCategory)}
            >
              {PROJECT_CATEGORY_CARDS.map((card) => (
                <option key={card.value} value={card.value}>
                  {card.label}
                </option>
              ))}
            </select>
          </FormField>
          <FormField id="project-location" label="Location">
            <input id="project-location" className="input" value={values.location} onChange={(event) => update("location", event.target.value)} />
          </FormField>
          <FormField id="project-completed" label="Completion date">
            <input
              id="project-completed"
              type="date"
              className="input"
              value={values.completed_on}
              onChange={(event) => update("completed_on", event.target.value)}
            />
          </FormField>
          <FormField id="project-sort" label="Display order" error={errors.sort_order} hint="Lower numbers appear first">
            <input
              id="project-sort"
              type="number"
              className={inputClass(errors.sort_order)}
              value={values.sort_order}
              onChange={(event) => update("sort_order", event.target.value)}
            />
          </FormField>
        </div>

        <FormField id="project-summary" label="Short summary *" error={errors.summary}>
          <textarea id="project-summary" rows={2} className={inputClass(errors.summary)} value={values.summary} onChange={(event) => update("summary", event.target.value)} />
        </FormField>

        <FormField id="project-description" label="Full description" error={errors.description}>
          <textarea
            id="project-description"
            rows={6}
            className={inputClass(errors.description)}
            value={values.description}
            onChange={(event) => update("description", event.target.value)}
          />
        </FormField>

        <div className="space-y-3">
          <p className="label">Cover image</p>
          <div className="flex flex-wrap items-center gap-4">
            {coverUrl ? (
              <div className="relative">
                <img src={coverUrl} alt="Current cover" className="h-24 w-32 rounded-lg object-cover" />
                <button
                  type="button"
                  aria-label="Remove cover image"
                  onClick={() => setCoverUrl(null)}
                  className="absolute -right-2 -top-2 rounded-full bg-white p-1 shadow ring-1 ring-neutral-200"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            ) : (
              <div className="flex h-24 w-32 items-center justify-center rounded-lg bg-neutral-100 text-xs text-neutral-500">No cover</div>
            )}
            <ImageUploadButton
              label="Upload cover"
              disabled={uploading}
              onFiles={(files) => uploadFiles(files, (url) => setCoverUrl(url))}
              multiple={false}
            />
          </div>
        </div>

        <div className="space-y-3">
          <p className="label">Gallery images</p>
          {galleryUrls.length > 0 && (
            <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4">
              {galleryUrls.map((url) => (
                <li key={url} className="relative">
                  <img src={url} alt="Gallery image" className="aspect-square w-full rounded-lg object-cover" />
                  <button
                    type="button"
                    aria-label="Remove gallery image"
                    onClick={() => setGalleryUrls((previous) => previous.filter((item) => item !== url))}
                    className="absolute -right-2 -top-2 rounded-full bg-white p-1 shadow ring-1 ring-neutral-200"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <ImageUploadButton
            label="Add gallery images"
            disabled={uploading}
            onFiles={(files) => uploadFiles(files, (url) => setGalleryUrls((previous) => [...previous, url]))}
            multiple
          />
          {errors.image && <p className="text-sm font-medium text-error-700">{errors.image}</p>}
        </div>

        <label className="flex items-center gap-3 text-sm font-medium text-neutral-800">
          <input
            type="checkbox"
            className="h-4 w-4 rounded border-neutral-300 text-primary-700 focus:ring-primary-500"
            checked={values.is_published}
            onChange={(event) => update("is_published", event.target.checked)}
          />
          Publish on the website
        </label>

        <div className="flex flex-col-reverse gap-3 border-t border-neutral-100 pt-6 sm:flex-row sm:justify-end">
          <button type="button" onClick={onClose} className="btn-outline-navy">
            Cancel
          </button>
          <button type="submit" className="btn-navy" disabled={uploading || saving}>
            {(uploading || saving) && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {uploading ? "Uploading..." : saving ? "Saving..." : "Save project"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function ImageUploadButton({
  label,
  disabled,
  multiple,
  onFiles,
}: {
  label: string;
  disabled: boolean;
  multiple: boolean;
  onFiles: (files: FileList | null) => void;
}) {
  const id = `upload-${label.replace(/\s+/g, "-").toLowerCase()}`;
  return (
    <>
      <label
        htmlFor={id}
        className={`btn-outline-navy cursor-pointer px-4 py-2 text-sm ${disabled ? "pointer-events-none opacity-60" : ""}`}
      >
        <ImagePlus className="h-4 w-4" aria-hidden="true" />
        {label}
      </label>
      <input
        id={id}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple={multiple}
        className="sr-only"
        disabled={disabled}
        onChange={(event) => {
          onFiles(event.target.files);
          event.target.value = "";
        }}
      />
    </>
  );
}
