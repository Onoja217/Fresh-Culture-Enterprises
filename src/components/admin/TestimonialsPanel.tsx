import { useState, type FormEvent } from "react";
import { Loader as Loader2, Pencil, Plus, Star, Trash2 } from "lucide-react";
import Modal from "./Modal";
import FormField from "../forms/FormField";
import LoadingScreen from "../LoadingScreen";
import { useAsyncData } from "../../hooks/useAsyncData";
import {
  deleteTestimonial,
  listAllTestimonials,
  saveTestimonial,
  type TestimonialInput,
} from "../../services/content";
import type { Testimonial } from "../../types/database";

type Editing = { mode: "create" } | { mode: "edit"; testimonial: Testimonial } | null;

interface FormValues {
  author_name: string;
  author_role: string;
  company: string;
  quote: string;
  rating: string;
  sort_order: string;
  is_published: boolean;
}

type FormErrors = Partial<Record<keyof FormValues, string>>;

export default function TestimonialsPanel() {
  const { data, loading, error, reload } = useAsyncData(listAllTestimonials, []);
  const [editing, setEditing] = useState<Editing>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const testimonials = data ?? [];

  const remove = async (testimonial: Testimonial) => {
    if (!window.confirm(`Delete the testimonial from ${testimonial.author_name}?`)) return;
    setActionError(null);
    try {
      await deleteTestimonial(testimonial.id);
      reload();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "The testimonial could not be deleted.");
    }
  };

  return (
    <section aria-labelledby="testimonials-admin-heading">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 id="testimonials-admin-heading" className="text-3xl">Testimonials</h1>
          <p className="mt-1 text-sm text-neutral-600">
            Only add feedback that a real client has given you and agreed to share. Published items appear on the website.
          </p>
        </div>
        <button type="button" onClick={() => setEditing({ mode: "create" })} className="btn-navy self-start sm:self-auto">
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add testimonial
        </button>
      </div>

      {actionError && (
        <div role="alert" className="mb-6 rounded-md bg-error-50 px-4 py-3 text-sm font-medium text-error-700">
          {actionError}
        </div>
      )}

      {loading && <LoadingScreen />}

      {!loading && error && (
        <div role="alert" className="rounded-xl bg-error-50 p-6 text-center">
          <p className="font-medium text-error-700">{error}</p>
          <button type="button" onClick={reload} className="btn-navy mt-4">
            Try again
          </button>
        </div>
      )}

      {!loading && !error && testimonials.length === 0 && (
        <div className="rounded-xl bg-white p-10 text-center text-neutral-600 shadow-sm">
          No testimonials yet. The testimonials section stays hidden on the website until you publish one.
        </div>
      )}

      {!loading && !error && testimonials.length > 0 && (
        <ul className="divide-y divide-neutral-100 overflow-hidden rounded-xl bg-white shadow-sm">
          {testimonials.map((item) => (
            <li key={item.id} className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-neutral-900">
                  {item.author_name}
                  {item.company && <span className="font-normal text-neutral-600">, {item.company}</span>}
                </p>
                <p className="mt-1 line-clamp-2 text-sm text-neutral-600">{item.quote}</p>
                <p className="mt-2 inline-flex items-center gap-1 text-sm text-accent-700" aria-label={`Rating ${item.rating} of 5`}>
                  {Array.from({ length: item.rating }, (_, index) => (
                    <Star key={index} className="h-4 w-4 fill-current" aria-hidden="true" />
                  ))}
                </p>
              </div>
              <span
                className={`inline-flex w-fit rounded-full px-2.5 py-1 text-xs font-semibold ${
                  item.is_published ? "bg-secondary-50 text-secondary-700" : "bg-neutral-100 text-neutral-600"
                }`}
              >
                {item.is_published ? "Published" : "Hidden"}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setEditing({ mode: "edit", testimonial: item })}
                  className="inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm font-semibold text-primary-700 hover:bg-primary-50"
                >
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => remove(item)}
                  className="inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm font-semibold text-error-700 hover:bg-error-50"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {editing && (
        <TestimonialForm
          testimonial={editing.mode === "edit" ? editing.testimonial : null}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            reload();
          }}
        />
      )}
    </section>
  );
}

function TestimonialForm({
  testimonial,
  onClose,
  onSaved,
}: {
  testimonial: Testimonial | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [values, setValues] = useState<FormValues>({
    author_name: testimonial?.author_name ?? "",
    author_role: testimonial?.author_role ?? "",
    company: testimonial?.company ?? "",
    quote: testimonial?.quote ?? "",
    rating: String(testimonial?.rating ?? 5),
    sort_order: String(testimonial?.sort_order ?? 0),
    is_published: testimonial?.is_published ?? false,
  });
  const [errors, setErrors] = useState<FormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const update = <K extends keyof FormValues>(key: K, value: FormValues[K]) => {
    setValues((previous) => ({ ...previous, [key]: value }));
  };

  const validate = (): FormErrors => {
    const next: FormErrors = {};
    if (values.author_name.trim().length < 2) next.author_name = "Enter the client's name.";
    if (values.quote.trim().length < 20) next.quote = "The quote should be at least 20 characters.";
    else if (values.quote.trim().length > 1000) next.quote = "Keep the quote to 1000 characters or fewer.";
    const rating = Number(values.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) next.rating = "Choose a rating from 1 to 5.";
    const sort = Number(values.sort_order);
    if (!Number.isInteger(sort) || sort < -1000 || sort > 1000) next.sort_order = "Enter a whole number between -1000 and 1000.";
    return next;
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    const validation = validate();
    setErrors(validation);
    setFormError(null);
    if (Object.keys(validation).length > 0) return;

    const input: TestimonialInput = {
      author_name: values.author_name.trim(),
      author_role: values.author_role.trim() || null,
      company: values.company.trim() || null,
      quote: values.quote.trim(),
      rating: Number(values.rating),
      is_published: values.is_published,
      sort_order: Number(values.sort_order),
    };

    setSaving(true);
    try {
      await saveTestimonial(testimonial?.id ?? null, input);
      onSaved();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "The testimonial could not be saved.");
    } finally {
      setSaving(false);
    }
  };

  const inputClass = (error?: string) => `input ${error ? "border-error-500" : ""}`;

  return (
    <Modal title={testimonial ? "Edit testimonial" : "New testimonial"} onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate className="space-y-6">
        {formError && (
          <div role="alert" className="rounded-md bg-error-50 px-4 py-3 text-sm font-medium text-error-700">
            {formError}
          </div>
        )}

        <div className="grid gap-6 sm:grid-cols-2">
          <FormField id="testimonial-name" label="Client name *" error={errors.author_name}>
            <input id="testimonial-name" className={inputClass(errors.author_name)} value={values.author_name} onChange={(event) => update("author_name", event.target.value)} />
          </FormField>
          <FormField id="testimonial-role" label="Job title">
            <input id="testimonial-role" className="input" value={values.author_role} onChange={(event) => update("author_role", event.target.value)} />
          </FormField>
          <FormField id="testimonial-company" label="Company">
            <input id="testimonial-company" className="input" value={values.company} onChange={(event) => update("company", event.target.value)} />
          </FormField>
          <FormField id="testimonial-rating" label="Rating *" error={errors.rating}>
            <select id="testimonial-rating" className="input" value={values.rating} onChange={(event) => update("rating", event.target.value)}>
              {[5, 4, 3, 2, 1].map((value) => (
                <option key={value} value={value}>
                  {value} star{value === 1 ? "" : "s"}
                </option>
              ))}
            </select>
          </FormField>
          <FormField id="testimonial-sort" label="Display order" error={errors.sort_order} hint="Lower numbers appear first">
            <input id="testimonial-sort" type="number" className={inputClass(errors.sort_order)} value={values.sort_order} onChange={(event) => update("sort_order", event.target.value)} />
          </FormField>
        </div>

        <FormField id="testimonial-quote" label="Client feedback *" error={errors.quote}>
          <textarea id="testimonial-quote" rows={5} className={inputClass(errors.quote)} value={values.quote} onChange={(event) => update("quote", event.target.value)} />
        </FormField>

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
          <button type="submit" className="btn-navy" disabled={saving}>
            {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {saving ? "Saving..." : "Save testimonial"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
