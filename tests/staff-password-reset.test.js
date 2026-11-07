import test from "node:test";
import assert from "node:assert/strict";
import { onRequestPost } from "../functions/api/staff-password-reset.js";

const ENV = {
  PRODUCTION_HOST: "freshcultureenterprises.com.ng",
  SUPABASE_URL: "https://supabase.example.test",
  SUPABASE_SECRET_KEY: "sb_secret_test_key",
  RESEND_API_KEY: "test-resend-key",
  TURNSTILE_SECRET_KEY: "test-turnstile-secret",
  ENQUIRY_RATE_LIMIT_SECRET: "test-rate-limit-secret",
};

function request(payload = {}, headers = {}) {
  return new Request("https://freshcultureenterprises.com.ng/api/staff-password-reset", {
    method: "POST",
    headers: {
      origin: "https://freshcultureenterprises.com.ng",
      "cf-connecting-ip": "203.0.113.10",
      "content-type": "application/json",
      ...headers,
    },
    body: JSON.stringify({ email: "staff@example.test", turnstileToken: "valid-turnstile-token", ...payload }),
  });
}

function response(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

function mockFetch(handler) {
  const original = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (input, init = {}) => {
    calls.push({ url: String(input), init });
    return handler(String(input), init);
  };
  return { calls, restore: () => { globalThis.fetch = original; } };
}

function validCalls(url, init) {
  if (url.includes("siteverify")) {
    return response({ success: true, hostname: ENV.PRODUCTION_HOST, action: "password_reset" });
  }
  if (url.endsWith("/rest/v1/rpc/consume_enquiry_ip_rate_limit")) {
    assert.equal(init.headers.apikey, ENV.SUPABASE_SECRET_KEY);
    return response(true);
  }
  if (url.endsWith("/auth/v1/admin/generate_link")) {
    assert.equal(init.headers.apikey, ENV.SUPABASE_SECRET_KEY);
    const body = JSON.parse(init.body);
    assert.equal(body.type, "recovery");
    assert.equal(body.options.redirect_to, "https://freshcultureenterprises.com.ng/auth/confirm");
    assert.equal(init.headers.authorization, undefined);
    return response({ properties: { hashed_token: "one-time-hashed-token-value" }, user: { email: "staff@example.test" } });
  }
  if (url === "https://api.resend.com/emails") {
    assert.equal(init.headers.authorization, "Bearer test-resend-key");
    const body = JSON.parse(init.body);
    assert.deepEqual(body.to, ["staff@example.test"]);
    assert.match(body.html, /\/auth\/confirm\?token_hash=one-time-hashed-token-value&amp;type=recovery/);
    assert.match(body.text, /token_hash=one-time-hashed-token-value/);
    return response({ id: "email-id" });
  }
  throw new Error("Unexpected request: " + url);
}

test("rejects cross-origin requests before outbound calls", async () => {
  const fetcher = mockFetch(() => { throw new Error("must not call external services"); });
  try {
    const result = await onRequestPost({ request: request({}, { origin: "https://attacker.example" }), env: ENV });
    assert.equal(result.status, 403);
    assert.equal(fetcher.calls.length, 0);
  } finally { fetcher.restore(); }
});

test("fails closed on preview hosts", async () => {
  const fetcher = mockFetch(() => { throw new Error("preview must not call services"); });
  try {
    const req = new Request("https://preview.freshcultureenterprises.pages.dev/api/staff-password-reset", {
      method: "POST", headers: { origin: "https://preview.freshcultureenterprises.pages.dev", "content-type": "application/json" },
      body: JSON.stringify({ email: "staff@example.test", turnstileToken: "token" }),
    });
    const result = await onRequestPost({ request: req, env: ENV });
    assert.equal(result.status, 503);
    assert.equal(fetcher.calls.length, 0);
  } finally { fetcher.restore(); }
});

test("rejects invalid email without contacting providers", async () => {
  const fetcher = mockFetch(() => { throw new Error("invalid input must not call providers"); });
  try {
    const result = await onRequestPost({ request: request({ email: "not-an-email" }), env: ENV });
    assert.equal(result.status, 400);
    assert.equal(fetcher.calls.length, 0);
  } finally { fetcher.restore(); }
});

test("validates Turnstile, rate-limits, generates a recovery link and sends through Resend", async () => {
  const fetcher = mockFetch(validCalls);
  try {
    const result = await onRequestPost({ request: request(), env: ENV });
    assert.equal(result.status, 200);
    assert.deepEqual(await result.json(), { ok: true, message: "If an account exists for that address, a password reset email is on its way." });
    assert.deepEqual(fetcher.calls.map((call) => call.url), [
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      "https://supabase.example.test/rest/v1/rpc/consume_enquiry_ip_rate_limit",
      "https://supabase.example.test/auth/v1/admin/generate_link",
      "https://api.resend.com/emails",
    ]);
  } finally { fetcher.restore(); }
});

test("does not disclose whether an email belongs to an account", async () => {
  const fetcher = mockFetch((url) => {
    if (url.includes("siteverify")) return response({ success: true, hostname: ENV.PRODUCTION_HOST, action: "password_reset" });
    if (url.endsWith("/rest/v1/rpc/consume_enquiry_ip_rate_limit")) return response(true);
    if (url.endsWith("/auth/v1/admin/generate_link")) return response({ message: "User not found" }, 404);
    throw new Error("unknown email must not be sent through Resend");
  });
  try {
    const result = await onRequestPost({ request: request(), env: ENV });
    assert.equal(result.status, 200);
    assert.match((await result.json()).message, /If an account exists/);
    assert.equal(fetcher.calls.some((call) => call.url === "https://api.resend.com/emails"), false);
  } finally { fetcher.restore(); }
});

test("rejects requests after the IP rate limit is exhausted", async () => {
  const fetcher = mockFetch((url) => {
    if (url.includes("siteverify")) return response({ success: true, hostname: ENV.PRODUCTION_HOST, action: "password_reset" });
    if (url.endsWith("/rest/v1/rpc/consume_enquiry_ip_rate_limit")) return response(false);
    throw new Error("rate limited request must stop");
  });
  try {
    const result = await onRequestPost({ request: request(), env: ENV });
    assert.equal(result.status, 429);
    assert.equal(fetcher.calls.length, 2);
  } finally { fetcher.restore(); }
});

test("fails closed when required secrets are missing", async () => {
  const result = await onRequestPost({ request: request(), env: { PRODUCTION_HOST: ENV.PRODUCTION_HOST } });
  assert.equal(result.status, 503);
});
