const MAX_BODY_BYTES = 8 * 1024;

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
  const body = new URLSearchParams({ secret, response: token, remoteip: ip });
  const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
    method: "POST",
    body,
  });
  if (!response.ok) return false;
  const result = await response.json();
  return result.success === true && result.hostname === hostname && result.action === "password_reset";
}

async function supabaseRequest(baseUrl, secretKey, path, options = {}) {
  return fetch(`${baseUrl.replace(/\/$/, "")}${path}`, {
    ...options,
    headers: {
      apikey: secretKey,
      ...options.headers,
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

async function sendResetEmail(apiKey, email, resetUrl) {
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      authorization: `Bearer ${apiKey}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({
      from: "Fresh Culture Enterprises <no-reply@freshcultureenterprises.com.ng>",
      to: [email],
      subject: "Reset your Fresh Culture staff password",
      html: `<!doctype html><html><body style="font-family:Arial,sans-serif;color:#172033;line-height:1.6"><h2>Reset your password</h2><p>We received a request to reset the password for your Fresh Culture staff account.</p><p><a href="${escapeHtml(resetUrl)}" style="display:inline-block;padding:12px 20px;background:#14243b;color:#fff;text-decoration:none;border-radius:6px">Reset password</a></p><p>This link is single-use and expires. If you did not request this, you can safely ignore this email.</p></body></html>`,
      text: `We received a request to reset your Fresh Culture staff password. Open this secure link to continue: ${resetUrl}\n\nIf you did not request this, ignore this email.`,
    }),
  });
  return response.ok;
}

export async function onRequestPost({ request, env }) {
  const url = new URL(request.url);
  const genericResponse = () => json(200, {
    ok: true,
    message: "If an account exists for that address, a password reset email is on its way.",
  });

  if (!env.PRODUCTION_HOST || url.hostname !== env.PRODUCTION_HOST) {
    return json(503, { error: "Password recovery is unavailable on this deployment." });
  }
  if (request.headers.get("origin") !== url.origin) {
    return json(403, { error: "Request origin is not allowed." });
  }

  const supabaseUrl = env.SUPABASE_URL;
  const supabaseSecretKey = env.SUPABASE_SECRET_KEY;
  if (
    !supabaseUrl || !supabaseSecretKey || !env.RESEND_API_KEY
    || !env.TURNSTILE_SECRET_KEY || !env.ENQUIRY_RATE_LIMIT_SECRET
  ) {
    return json(503, { error: "Password recovery is not configured." });
  }

  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > MAX_BODY_BYTES) return json(413, { error: "Request is too large." });

  let payload;
  try {
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) {
      return json(413, { error: "Request is too large." });
    }
    payload = JSON.parse(raw);
  } catch {
    return json(400, { error: "Invalid request." });
  }

  const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
  const token = typeof payload.turnstileToken === "string" ? payload.turnstileToken : "";
  if (
    email.length < 3 || email.length > 254
    || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    || token.length < 10 || token.length > 2048
  ) {
    return json(400, { error: "Enter a valid email address and complete security verification." });
  }

  const ip = request.headers.get("cf-connecting-ip");
  if (!ip) return json(503, { error: "The request could not be verified." });

  const captchaValid = await verifyTurnstile(token, ip, env.TURNSTILE_SECRET_KEY, url.hostname).catch(() => false);
  if (!captchaValid) {
    return json(403, { error: "Security verification expired. Please complete it again." });
  }

  // Reuse the already-tested per-IP limiter. This keeps repeated reset requests
  // from hammering Auth or Resend without introducing a new production SQL change.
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
    return json(503, { error: "We could not process the request right now. Please try again shortly." });
  }
  if (await rateLimitResponse.json().catch(() => false) !== true) {
    return json(429, { error: "Too many requests. Please wait before trying again." });
  }

  // Admin generate_link creates a one-time recovery link without using Supabase SMTP.
  const linkResponse = await supabaseRequest(
    supabaseUrl,
    supabaseSecretKey,
    "/auth/v1/admin/generate_link",
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify({
        type: "recovery",
        email,
        options: { redirect_to: `${url.origin}/auth/confirm` },
      }),
    },
  ).catch(() => null);

  if (!linkResponse) {
    return json(503, { error: "Password recovery is temporarily unavailable." });
  }

  if (linkResponse.status === 404 || linkResponse.status === 422) {
    // Do not disclose whether an email belongs to a registered staff account.
    return genericResponse();
  }
  if (!linkResponse.ok) {
    console.error("Password recovery link generation failed", { status: linkResponse.status });
    return json(503, { error: "Password recovery is temporarily unavailable." });
  }

  const linkData = await linkResponse.json().catch(() => null);
  const hashedToken = linkData?.properties?.hashed_token || linkData?.hashed_token;
  const generatedEmail = linkData?.user?.email || email;
  if (typeof hashedToken !== "string" || hashedToken.length < 10 || hashedToken.length > 2048) {
    console.error("Password recovery response did not include a valid hashed token");
    return json(503, { error: "Password recovery is temporarily unavailable." });
  }

  // AuthConfirmPage verifies token_hash with verifyOtp(); do not send the
  // generated action_link, which follows Supabase's hosted verify redirect flow.
  const resetUrl = new URL("/auth/confirm", url.origin);
  resetUrl.searchParams.set("token_hash", hashedToken);
  resetUrl.searchParams.set("type", "recovery");

  const delivered = await sendResetEmail(
    env.RESEND_API_KEY,
    generatedEmail,
    resetUrl.toString(),
  ).catch(() => false);
  if (!delivered) {
    console.error("Password recovery email delivery failed");
    return json(503, { error: "We could not send the reset email. Please try again later." });
  }

  return genericResponse();
}
