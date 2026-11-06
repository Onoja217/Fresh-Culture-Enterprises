import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { CircleCheck as CheckCircle2, Loader as Loader2, Paperclip } from "lucide-react";
import FormField, { describedBy } from "./FormField";
import {
  CONTACT_METHOD_OPTIONS,
  SERVICE_OPTIONS,
  validateEnquiry,
  type EnquiryFormErrors,
  type EnquiryFormValues,
} from "../../lib/validation";
import { submitEnquiry } from "../../services/enquiries";

interface TurnstileOptions {
  sitekey: string;
  action: string;
  callback: (token: string) => void;
  "expired-callback": () => void;
  "error-callback": () => void;
}

declare global {
  interface Window {
    turnstile?: {
      render: (container: HTMLElement, options: TurnstileOptions) => string;
      reset: (widgetId?: string) => void;
      remove: (widgetId: string) => void;
    };
    turnstileLoadPromise?: Promise<void>;
  }
}

function loadTurnstile(): Promise<void> {
  if (window.turnstile) return Promise.resolve();
  if (window.turnstileLoadPromise) return window.turnstileLoadPromise;
  window.turnstileLoadPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Turnstile could not be loaded."));
    document.head.appendChild(script);
  });
  return window.turnstileLoadPromise;
}

const EMPTY_VALUES: EnquiryFormValues = {
  full_name: "",
  email: "",
  phone: "",
  service_slug: "",
  location: "",
  message: "",
  preferred_contact: "phone",
};

type SubmitState = "idle" | "submitting" | "success";

interface EnquiryFormProps {
  kind: "quote" | "contact";
  initialService?: string;
}

export default function EnquiryForm({ kind, initialService = "" }: EnquiryFormProps) {
  const isQuote = kind === "quote";
  const [values, setValues] = useState<EnquiryFormValues>({ ...EMPTY_VALUES, service_slug: initialService });
  const [attachment, setAttachment] = useState<File | null>(null);
  const [consent, setConsent] = useState(false);
  const [honeypot, setHoneypot] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileLoadError, setTurnstileLoadError] = useState(false);
  const turnstileContainer = useRef<HTMLDivElement>(null);
  const turnstileWidget = useRef<string | null>(null);
  const turnstileSiteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY;
  const [errors, setErrors] = useState<EnquiryFormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [state, setState] = useState<SubmitState>("idle");
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!turnstileSiteKey || state === "success" || !turnstileContainer.current) return;
    let cancelled = false;

    void loadTurnstile()
      .then(() => {
        if (cancelled || !turnstileContainer.current || !window.turnstile) return;
        turnstileWidget.current = window.turnstile.render(turnstileContainer.current, {
          sitekey: turnstileSiteKey,
          action: "enquiry",
          callback: (token) => {
            setTurnstileToken(token);
            setTurnstileLoadError(false);
          },
          "expired-callback": () => setTurnstileToken(""),
          "error-callback": () => {
            setTurnstileToken("");
            setTurnstileLoadError(true);
          },
        });
      })
      .catch(() => setTurnstileLoadError(true));

    return () => {
      cancelled = true;
      if (turnstileWidget.current && window.turnstile) {
        window.turnstile.remove(turnstileWidget.current);
        turnstileWidget.current = null;
      }
    };
  }, [turnstileSiteKey, state]);

  const setField = (field: keyof EnquiryFormValues) => (event: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    setValues((previous) => ({ ...previous, [field]: event.target.value }));
  };

  const resetForm = () => {
    setValues({ ...EMPTY_VALUES, service_slug: initialService });
    setAttachment(null);
    setConsent(false);
    if (fileInput.current) fileInput.current.value = "";
    setErrors({});
    setFormError(null);
    setTurnstileToken("");
    if (turnstileWidget.current) window.turnstile?.reset(turnstileWidget.current);
    setState("idle");
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (state === "submitting") return;

    const validation = validateEnquiry(values, {
      requireService: isQuote,
      attachment: isQuote ? attachment : null,
      consent,
    });
    setErrors(validation);
    setFormError(null);
    if (Object.keys(validation).length > 0) return;

    if (!turnstileSiteKey || !turnstileToken) {
      setFormError("Please complete the security check before sending your enquiry.");
      return;
    }

    setState("submitting");
    try {
      await submitEnquiry({
        kind,
        full_name: values.full_name.trim(),
        email: values.email.trim(),
        phone: values.phone.trim(),
        service_slug: isQuote ? values.service_slug : null,
        location: isQuote ? values.location.trim() : null,
        message: values.message.trim(),
        preferred_contact: values.preferred_contact,
        attachment,
        turnstile_token: turnstileToken,
        company_website: honeypot,
      });
      setState("success");
    } catch (error) {
      setFormError(error instanceof Error ? error.message : "Something went wrong. Please try again.");
      setTurnstileToken("");
      if (turnstileWidget.current) window.turnstile?.reset(turnstileWidget.current);
      setState("idle");
    }
  };

  if (state === "success") {
    return (
      <div className="rounded-2xl border border-secondary-100 bg-secondary-50 p-8 text-center sm:p-12" role="status">
        <CheckCircle2 className="mx-auto h-14 w-14 text-secondary-600" aria-hidden="true" />
        <h2 className="mt-6 text-2xl sm:text-3xl">Thank you, we have received your {isQuote ? "request" : "message"}.</h2>
        <p className="mx-auto mt-4 max-w-md text-neutral-600">
          Our team will review your details and contact you using your preferred method.
        </p>
        <button type="button" onClick={resetForm} className="btn-outline-navy mt-8">
          Send another {isQuote ? "request" : "message"}
        </button>
      </div>
    );
  }

  const fieldClass = (error?: string) => `input ${error ? "border-error-500 focus:border-error-500" : ""}`;
  const submitting = state === "submitting";

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6" aria-label={isQuote ? "Request a quote" : "Contact us"}>
      {formError && (
        <div role="alert" className="rounded-md border border-error-500/40 bg-error-50 px-4 py-3 text-sm font-medium text-error-700">
          {formError}
        </div>
      )}

      <div className="grid gap-6 sm:grid-cols-2">
        <FormField id="full_name" label="Full name *" error={errors.full_name}>
          <input
            id="full_name"
            name="full_name"
            autoComplete="name"
            className={fieldClass(errors.full_name)}
            value={values.full_name}
            onChange={setField("full_name")}
            aria-invalid={Boolean(errors.full_name)}
            aria-describedby={describedBy("full_name", errors.full_name)}
          />
        </FormField>

        <FormField id="email" label="Email address *" error={errors.email}>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            className={fieldClass(errors.email)}
            value={values.email}
            onChange={setField("email")}
            aria-invalid={Boolean(errors.email)}
            aria-describedby={describedBy("email", errors.email)}
          />
        </FormField>

        <FormField id="phone" label="Phone number *" error={errors.phone}>
          <input
            id="phone"
            name="phone"
            type="tel"
            autoComplete="tel"
            className={fieldClass(errors.phone)}
            value={values.phone}
            onChange={setField("phone")}
            aria-invalid={Boolean(errors.phone)}
            aria-describedby={describedBy("phone", errors.phone)}
          />
        </FormField>

        <FormField id="preferred_contact" label="Preferred contact method *" error={errors.preferred_contact}>
          <select
            id="preferred_contact"
            name="preferred_contact"
            className={fieldClass(errors.preferred_contact)}
            value={values.preferred_contact}
            onChange={setField("preferred_contact")}
            aria-invalid={Boolean(errors.preferred_contact)}
          >
            {CONTACT_METHOD_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </FormField>

        {isQuote && (
          <FormField id="service_slug" label="Service category *" error={errors.service_slug}>
            <select
              id="service_slug"
              name="service_slug"
              className={fieldClass(errors.service_slug)}
              value={values.service_slug}
              onChange={setField("service_slug")}
              aria-invalid={Boolean(errors.service_slug)}
            >
              <option value="">Select a service</option>
              {SERVICE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </FormField>
        )}

        {isQuote && (
          <FormField id="location" label="Project location *" error={errors.location} hint="Town, area or postcode">
            <input
              id="location"
              name="location"
              className={fieldClass(errors.location)}
              value={values.location}
              onChange={setField("location")}
              aria-invalid={Boolean(errors.location)}
              aria-describedby={describedBy("location", errors.location, true)}
            />
          </FormField>
        )}
      </div>

      <FormField id="message" label={isQuote ? "Project description *" : "Your message *"} error={errors.message}>
        <textarea
          id="message"
          name="message"
          rows={6}
          className={fieldClass(errors.message)}
          value={values.message}
          onChange={setField("message")}
          placeholder={isQuote ? "Tell us what you need, the size of the property, and your timeline." : "How can we help?"}
          aria-invalid={Boolean(errors.message)}
          aria-describedby={describedBy("message", errors.message)}
        />
      </FormField>

      {isQuote && (
        <FormField
          id="attachment"
          label="Photo or document (optional)"
          error={errors.attachment}
          hint="JPG, PNG, WebP or PDF, up to 10 MB"
        >
          <label
            htmlFor="attachment"
            className={`flex cursor-pointer items-center gap-3 rounded-md border border-dashed px-4 py-4 text-sm transition-colors hover:border-primary-500 hover:bg-primary-50 ${
              errors.attachment ? "border-error-500" : "border-neutral-300"
            }`}
          >
            <Paperclip className="h-5 w-5 shrink-0 text-primary-700" aria-hidden="true" />
            <span className="truncate text-neutral-700">{attachment ? attachment.name : "Choose a file"}</span>
          </label>
          <input
            id="attachment"
            ref={fileInput}
            type="file"
            accept="image/jpeg,image/png,image/webp,application/pdf"
            className="sr-only"
            onChange={(event) => setAttachment(event.target.files?.[0] ?? null)}
            aria-describedby={describedBy("attachment", errors.attachment, true)}
          />
        </FormField>
      )}

      <div className="absolute -left-[9999px] h-0 w-0 overflow-hidden" aria-hidden="true">
        <label htmlFor="company_website">Leave this field empty</label>
        <input
          id="company_website"
          name="company_website"
          tabIndex={-1}
          autoComplete="off"
          value={honeypot}
          onChange={(event) => setHoneypot(event.target.value)}
        />
      </div>

      <div>
        <label className="flex items-start gap-3 text-sm text-neutral-700">
          <input
            type="checkbox"
            name="consent"
            checked={consent}
            onChange={(event) => setConsent(event.target.checked)}
            aria-invalid={Boolean(errors.consent)}
            aria-describedby={errors.consent ? "consent-error" : undefined}
            className="mt-1 h-4 w-4 shrink-0 rounded border-neutral-300 text-primary-700 focus:ring-primary-500"
          />
          <span>
            I agree that Fresh Culture Enterprises may contact me about this enquiry. We will handle your details in line
            with our <a href="/privacy" className="font-medium text-primary-700 underline underline-offset-2">Privacy Policy</a>.
          </span>
        </label>
        {errors.consent && (
          <p id="consent-error" className="mt-1.5 text-sm font-medium text-error-700">
            {errors.consent}
          </p>
        )}
      </div>

      <div className="space-y-2">
        {turnstileSiteKey ? (
          <>
            <div ref={turnstileContainer} aria-label="Security verification" />
            {turnstileLoadError && (
              <p role="alert" className="text-sm font-medium text-error-700">
                Security verification could not load. Please refresh the page or contact us directly.
              </p>
            )}
          </>
        ) : (
          <p role="alert" className="text-sm font-medium text-error-700">
            Secure enquiry verification is not configured. Please contact us by phone or email.
          </p>
        )}
      </div>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-neutral-500">Fields marked * are required.</p>
        <button type="submit" className="btn-navy w-full sm:w-auto sm:min-w-[220px]" disabled={submitting || !turnstileSiteKey || !turnstileToken}>
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Sending...
            </>
          ) : isQuote ? (
            "Request a Quote"
          ) : (
            "Send Message"
          )}
        </button>
      </div>
    </form>
  );
}
