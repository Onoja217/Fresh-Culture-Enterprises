import { useState, type FormEvent } from "react";
import { Loader as Loader2 } from "lucide-react";
import FormField from "../forms/FormField";
import LoadingScreen from "../LoadingScreen";
import { useAsyncData } from "../../hooks/useAsyncData";
import { fetchSiteSettings, saveSiteSettings } from "../../services/content";
import { GOOGLE_MAP_EMBED_PREFIX } from "../../lib/contact";
import type { SettingKey, SiteSettings } from "../../types/database";

const SETTING_KEYS: SettingKey[] = [
  "company_name", "address", "phone", "email", "whatsapp",
  "facebook", "instagram", "linkedin", "map_url",
];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^\+?[\d\s()-]{7,20}$/;
const SOCIAL_PATTERN = /^https:\/\/[^\s]+$/;

type Values = Record<SettingKey, string>;
type Errors = Partial<Record<SettingKey, string>>;

function toValues(settings: SiteSettings): Values {
  const values = {} as Values;
  for (const key of SETTING_KEYS) values[key] = settings[key] ?? "";
  return values;
}

function isValidWhatsAppNumber(value: string) {
  const trimmed = value.trim();
  const digits = trimmed.replace(/\D/g, "");
  if (trimmed.startsWith("+")) return digits.length >= 8 && digits.length <= 15;
  return /^0[789]\d{9}$/.test(digits);
}

function validate(values: Values): Errors {
  const errors: Errors = {};
  if (values.company_name.trim().length < 2) errors.company_name = "Enter the company name.";
  if (values.email && !EMAIL_PATTERN.test(values.email.trim())) errors.email = "Enter a valid email address.";
  if (values.phone && !PHONE_PATTERN.test(values.phone.trim())) errors.phone = "Enter a valid phone number.";
  if (values.whatsapp && !isValidWhatsAppNumber(values.whatsapp)) {
    errors.whatsapp = "Use a local Nigerian mobile number (080...) or an international number beginning with +.";
  }
  for (const key of ["facebook", "instagram", "linkedin"] as const) {
    if (values[key] && !SOCIAL_PATTERN.test(values[key].trim())) errors[key] = "Start with https:// and paste the full page address.";
  }
  if (values.map_url && !values.map_url.trim().startsWith(GOOGLE_MAP_EMBED_PREFIX)) {
    errors.map_url = "Paste the embed link from Google Maps (Share, then Embed a map).";
  }
  return errors;
}

export default function SettingsPanel() {
  const { data, loading, error, reload } = useAsyncData(fetchSiteSettings, []);
  return (
    <section aria-labelledby="settings-admin-heading">
      <div className="mb-6">
        <h1 id="settings-admin-heading" className="text-3xl">Company details</h1>
        <p className="mt-1 text-sm text-neutral-600">These details appear in the website footer and on the contact page. Leave a field empty to hide it.</p>
      </div>
      {loading && <LoadingScreen />}
      {!loading && error && (
        <div role="alert" className="rounded-xl bg-error-50 p-6 text-center">
          <p className="font-medium text-error-700">{error}</p>
          <button type="button" onClick={reload} className="btn-navy mt-4">Try again</button>
        </div>
      )}
      {!loading && !error && data && <SettingsForm initial={data} />}
    </section>
  );
}

function SettingsForm({ initial }: { initial: SiteSettings }) {
  const [values, setValues] = useState<Values>(() => toValues(initial));
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  const update = (key: SettingKey, value: string) => {
    setSaved(false);
    setValues((previous) => ({ ...previous, [key]: value }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;
    const validation = validate(values);
    setErrors(validation);
    setFormError(null);
    if (Object.keys(validation).length > 0) return;
    setSaving(true);
    try {
      await saveSiteSettings(values);
      setSaved(true);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "The company details could not be saved.");
    } finally {
      setSaving(false);
    }
  };

  const field = (key: SettingKey, label: string, options: { hint?: string; type?: string } = {}) => (
    <FormField id={`setting-${key}`} label={label} error={errors[key]} hint={options.hint}>
      <input
        id={`setting-${key}`}
        type={options.type ?? "text"}
        className={`input ${errors[key] ? "border-error-500" : ""}`}
        value={values[key]}
        onChange={(event) => update(key, event.target.value)}
      />
    </FormField>
  );

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-8 rounded-xl bg-white p-6 shadow-sm sm:p-8">
      {formError && <div role="alert" className="rounded-md bg-error-50 px-4 py-3 text-sm font-medium text-error-700">{formError}</div>}
      <fieldset className="grid gap-6 sm:grid-cols-2">
        <legend className="mb-4 text-lg font-semibold text-primary-700">Business details</legend>
        {field("company_name", "Company name *")}
        {field("address", "Address")}
        {field("phone", "Phone", { type: "tel" })}
        {field("email", "Email", { type: "email" })}
        {field("whatsapp", "WhatsApp number", { type: "tel", hint: "Use a Nigerian local mobile number (080...) or an international number beginning with +. Leave empty to hide." })}
      </fieldset>
      <fieldset className="grid gap-6 sm:grid-cols-2">
        <legend className="mb-4 text-lg font-semibold text-primary-700">Social media</legend>
        {field("facebook", "Facebook page", { type: "url" })}
        {field("instagram", "Instagram profile", { type: "url" })}
        {field("linkedin", "LinkedIn page", { type: "url" })}
      </fieldset>
      <fieldset className="space-y-6">
        <legend className="mb-4 text-lg font-semibold text-primary-700">Location map</legend>
        {field("map_url", "Google Maps embed link", { hint: "Only embed links from Google Maps are accepted. Leave empty to hide." })}
      </fieldset>
      <div className="flex flex-col gap-3 border-t border-neutral-100 pt-6 sm:flex-row sm:items-center sm:justify-between">
        <p role="status" className="text-sm font-medium text-secondary-700">{saved ? "Company details saved." : ""}</p>
        <button type="submit" className="btn-navy" disabled={saving}>
          {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          {saving ? "Saving..." : "Save company details"}
        </button>
      </div>
    </form>
  );
}
