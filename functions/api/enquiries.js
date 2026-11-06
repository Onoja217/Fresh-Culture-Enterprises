const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "application/pdf"]);
const SERVICE_SLUGS = new Set([
  "construction-renovation",
  "procurement",
  "cleaning",
  "facility-maintenance",
  "repairs-maintenance",
]);
const CONTACT_METHODS = new Set(["phone", "email", "whatsapp"]);

function json(status, body) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    },
  });
}

function text(form, key) {
  const value = form.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function validEmail(value) {
  const separator = value.indexOf("@");
  return value.length <= 254 && separator > 0 && separator === value.lastIndexOf("@")
    && value.slice(separator + 1).includes(".") && !/[ \t\r\n]/.test(value);
}

function validPhone(value) {
  return value.length >= 6 && value.length <= 30 && /^[0-9+() -]+$/.test(value);
}

async function validFileSignature(file) {
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const starts = (signature) => signature.every((byte, index) => bytes[index] === byte);
  if (file.type === "application/pdf") {
    return new TextDecoder().decode(bytes.slice(0, 5)) === "%PDF-";
  }
  if (file.type === "image/jpeg") return starts([0xff, 0xd8, 0xff]);
  if (file.type === "image/png") {
    return starts([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  }
  if (file.type === "image/webp") {
    return new TextDecoder().decode(bytes.slice(0, 4)) === "RIFF"
      && new TextDecoder().decode(bytes.slice(8, 12)) === "WEBP";
  }
  return false;
}

async function hashClientIp(ip, secret) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(ip));
  return Array.from(new Uint8Array(signature), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function verifyTurnstile(token, ip, secret, hostname) {
  const body = new URLSearchParams({
    secret,
    response: token,
    remoteip: ip,
  });
  const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    body,
  });
  if (!response.ok) return false;
  const result = await response.json();
  return result.success === true
    && result.hostname === hostname
    && result.action === "enquiry";
}

async function supabaseRequest(baseUrl, serviceKey, path, options = {}) {
  // Supabase's current sb_secret_* keys are opaque and must be sent only
  // in the apikey header. Legacy service_role JWTs also work this way.
  return fetch(`${baseUrl.replace(/\/$/, "")}${path}`, {
    ...options,
    headers: {
      apikey: serviceKey,
      ...(options.headers || {}),
    },
  });
}

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

async function sendEnquiryNotification(env, enquiry) {
  // Notifications remain opt-in until Fresh Culture verifies its sender in Resend.
  // Delivery is deliberately best-effort: it must never undo a saved enquiry.
  if (
    env.RESEND_NOTIFICATIONS_ENABLED !== "true"
    || !env.RESEND_API_KEY
    || !env.ENQUIRY_NOTIFICATION_FROM
    || !env.ENQUIRY_NOTIFICATION_TO
  ) {
    return;
  }

  const details = [
    ["Type", enquiry.kind],
    ["Name", enquiry.full_name],
    ["Email", enquiry.email],
    ["Phone", enquiry.phone],
    ["Preferred contact", enquiry.preferred_contact],
    ["Service", enquiry.service_slug || "—"],
    ["Location", enquiry.location || "—"],
    ["Message", enquiry.message],
  ];
  const html = details.map(([label, value]) =>
    `<p><strong>${escapeHtml(label)}:</strong> ${escapeHtml(value)}</p>`
  ).join("");

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        authorization: `Bearer ${env.RESEND_API_KEY}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        from: env.ENQUIRY_NOTIFICATION_FROM,
        to: [env.ENQUIRY_NOTIFICATION_TO],
        subject: `New Fresh Culture ${enquiry.kind} enquiry`,
        html,
      }),
    });

    if (!response.ok) {
      // Log only the provider status; never log enquiry content or credentials.
      console.error("Optional enquiry notification failed", { status: response.status });
    }
  } catch {
    // The enquiry is already safely stored. Record only a non-sensitive failure signal.
    console.error("Optional enquiry notification failed", { reason: "network_error" });
  }
}

async function readLimitedFormData(request, maxBytes) {
  if (!request.body) return { form: new FormData(), tooLarge: false };

  const reader = request.body.getReader();
  const chunks = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel();
        return { form: null, tooLarge: true };
      }
      chunks.push(value);
    }

    const contentType = request.headers.get("content-type");
    const response = new Response(new Blob(chunks), {
      headers: { "content-type": contentType || "application/octet-stream" },
    });
    return { form: await response.formData(), tooLarge: false };
  } catch (error) {
    await reader.cancel().catch(() => undefined);
    throw error;
  }
}

export async function onRequestPost({ request, env }) {
  const requestUrl = new URL(request.url);

  // Preview deployments share the production project URL and must never write
  // test enquiries into the live business database. Fail closed on every host
  // except the explicitly configured production hostname.
  if (!env.PRODUCTION_HOST || requestUrl.hostname !== env.PRODUCTION_HOST) {
    return json(503, { error: "Enquiry submission is disabled on preview deployments." });
  }

  const origin = request.headers.get("origin");
  if (!origin || origin !== requestUrl.origin) {
    return json(403, { error: "Request origin is not allowed." });
  }

  const supabaseUrl = env.SUPABASE_URL || env.VITE_SUPABASE_URL;
  const supabaseSecretKey = env.SUPABASE_SECRET_KEY || env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !supabaseSecretKey || !env.TURNSTILE_SECRET_KEY || !env.ENQUIRY_RATE_LIMIT_SECRET) {
    // Temporary runtime diagnostic: emit presence booleans only. Never log
    // secret values, prefixes, lengths, request data, or customer information.
    console.error("Enquiry runtime configuration check failed", {
      hasSupabaseUrl: Boolean(supabaseUrl),
      hasSupabaseSecretKey: Boolean(supabaseSecretKey),
      supabaseSecretKeySource: env.SUPABASE_SECRET_KEY
        ? "SUPABASE_SECRET_KEY"
        : env.SUPABASE_SERVICE_ROLE_KEY
          ? "SUPABASE_SERVICE_ROLE_KEY"
          : "none",
      hasTurnstileSecretKey: Boolean(env.TURNSTILE_SECRET_KEY),
      hasEnquiryRateLimitSecret: Boolean(env.ENQUIRY_RATE_LIMIT_SECRET),
    });
    return json(503, { error: "Secure enquiry submission is not configured yet. Please contact us by phone or email." });
  }

  const contentType = request.headers.get("content-type") || "";
  if (!contentType.toLowerCase().startsWith("multipart/form-data")) {
    return json(415, { error: "Unsupported request format." });
  }

  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > MAX_ATTACHMENT_BYTES + 64 * 1024) {
    return json(413, { error: "The attachment must be 10 MB or smaller." });
  }

  const ip = request.headers.get("cf-connecting-ip");
  if (!ip) {
    return json(503, { error: "The request could not be verified. Please try again." });
  }

  let parsedForm;
  try {
    parsedForm = await readLimitedFormData(request, MAX_ATTACHMENT_BYTES + 64 * 1024);
  } catch {
    return json(400, { error: "The enquiry form could not be read." });
  }
  if (parsedForm.tooLarge) {
    return json(413, { error: "The attachment must be 10 MB or smaller." });
  }
  const form = parsedForm.form;

  // Keep the honeypot as a server-side signal. Do not reveal whether it was triggered.
  if (text(form, "company_website")) {
    return json(201, { ok: true });
  }

  const kind = text(form, "kind");
  const fullName = text(form, "full_name");
  const email = text(form, "email").toLowerCase();
  const phone = text(form, "phone");
  const serviceSlug = text(form, "service_slug");
  const location = text(form, "location");
  const message = text(form, "message");
  const preferredContact = text(form, "preferred_contact");
  const token = text(form, "turnstile_token");

  if (
    !["quote", "contact"].includes(kind)
    || fullName.length < 2 || fullName.length > 120
    || !validEmail(email)
    || !validPhone(phone)
    || message.length < 10 || message.length > 3000
    || !CONTACT_METHODS.has(preferredContact)
    || (kind === "quote" && (!SERVICE_SLUGS.has(serviceSlug) || location.length < 2 || location.length > 200))
    || (kind === "contact" && (serviceSlug || location))
    || !token || token.length > 2048
  ) {
    return json(400, { error: "Please check the required enquiry details and try again." });
  }

  const attachmentValue = form.get("attachment");
  const attachment = attachmentValue instanceof File && attachmentValue.size > 0
    ? attachmentValue
    : null;
  if (attachment) {
    if (
      attachment.size > MAX_ATTACHMENT_BYTES
      || !ALLOWED_TYPES.has(attachment.type)
      || !(await validFileSignature(attachment))
    ) {
      return json(400, { error: "Attachments must be a valid JPG, PNG, WebP image or PDF no larger than 10 MB." });
    }
  }

  const captchaValid = await verifyTurnstile(
    token,
    ip,
    env.TURNSTILE_SECRET_KEY,
    requestUrl.hostname,
  ).catch(() => false);
  if (!captchaValid) {
    return json(403, { error: "Security verification expired or failed. Please complete it again." });
  }

  const ipHash = await hashClientIp(ip, env.ENQUIRY_RATE_LIMIT_SECRET);
  const rateLimitResponse = await supabaseRequest(
    supabaseUrl,
    supabaseSecretKey,
    "/rest/v1/rpc/consume_enquiry_ip_rate_limit",
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ p_ip_hash: ipHash }),
    },
  ).catch(() => null);

  if (!rateLimitResponse?.ok) {
    return json(503, { error: "We could not verify your request right now. Please try again shortly." });
  }
  const withinIpLimit = await rateLimitResponse.json().catch(() => false);
  if (withinIpLimit !== true) {
    return json(429, { error: "Too many requests from this connection. Please wait before trying again." });
  }

  const extensions = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "application/pdf": "pdf",
  };
  const attachmentPath = attachment
    ? `${crypto.randomUUID()}.${extensions[attachment.type]}`
    : null;
  let uploadedPath = null;

  try {
    if (attachment && attachmentPath) {
      const upload = await supabaseRequest(
        supabaseUrl,
        supabaseSecretKey,
        `/storage/v1/object/enquiry-attachments/${attachmentPath}`,
        {
          method: "POST",
          headers: {
            "content-type": attachment.type,
            "x-upsert": "false",
          },
          body: await attachment.arrayBuffer(),
        },
      );
      if (!upload.ok) {
        return json(502, { error: "We could not securely store your attachment. Please try again." });
      }
      uploadedPath = attachmentPath;
    }

    const insert = await supabaseRequest(
      supabaseUrl,
      supabaseSecretKey,
      "/rest/v1/enquiries",
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "prefer": "return=minimal",
        },
        body: JSON.stringify({
          kind,
          full_name: fullName,
          email,
          phone,
          service_slug: kind === "quote" ? serviceSlug : null,
          location: kind === "quote" ? location : null,
          message,
          preferred_contact: preferredContact,
          attachment_path: attachmentPath,
          status: "new",
        }),
      },
    );

    if (!insert.ok) {
      const errorBody = await insert.json().catch(() => ({}));
      if (uploadedPath) {
        await supabaseRequest(
          supabaseUrl,
          supabaseSecretKey,
          `/storage/v1/object/enquiry-attachments/${uploadedPath}`,
          { method: "DELETE" },
        ).catch(() => null);
      }
      if (errorBody.code === "P0001") {
        return json(429, { error: "Several enquiries were recently sent from this email address. Please wait before trying again." });
      }
      return json(502, { error: "We could not send your enquiry. Please try again." });
    }

    await sendEnquiryNotification(env, {
      kind,
      full_name: fullName,
      email,
      phone,
      preferred_contact: preferredContact,
      service_slug: kind === "quote" ? serviceSlug : "",
      location: kind === "quote" ? location : "",
      message,
    });

    return json(201, { ok: true });
  } catch {
    if (uploadedPath) {
      await supabaseRequest(
        supabaseUrl,
        supabaseSecretKey,
        `/storage/v1/object/enquiry-attachments/${uploadedPath}`,
        { method: "DELETE" },
      ).catch(() => null);
    }
    return json(502, { error: "We could not send your enquiry. Please try again." });
  }
}
