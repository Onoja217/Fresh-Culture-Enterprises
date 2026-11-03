import test from "node:test";
import assert from "node:assert/strict";
import { onRequestPost } from "../functions/api/enquiries.js";

const ENV = {
  SUPABASE_URL: "https://supabase.example.test",
  PRODUCTION_HOST: "example.pages.dev",
  SUPABASE_SECRET_KEY: "sb_secret_test_key",
  TURNSTILE_SECRET_KEY: "test-turnstile-secret",
  ENQUIRY_RATE_LIMIT_SECRET: "test-rate-limit-hmac-secret",
};

function makeForm(overrides = {}, attachment = null) {
  const form = new FormData();
  const values = {
    kind: "contact",
    full_name: "Test Customer",
    email: "customer@example.test",
    phone: "+2348012345678",
    service_slug: "",
    location: "",
    message: "Please contact me about your services.",
    preferred_contact: "email",
    turnstile_token: "test-turnstile-token",
    company_website: "",
    ...overrides,
  };
  for (const [key, value] of Object.entries(values)) form.set(key, value);
  if (attachment) form.set("attachment", attachment);
  return form;
}

function makeRequest(form, headers = {}) {
  return new Request("https://example.pages.dev/api/enquiries", {
    method: "POST",
    headers: {
      origin: "https://example.pages.dev",
      "cf-connecting-ip": "203.0.113.10",
      ...headers,
    },
    body: form,
  });
}

function response(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function mockFetch(handler) {
  const original = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    calls.push({ url, init });
    return handler(url, init, calls);
  };
  return {
    calls,
    restore() {
      globalThis.fetch = original;
    },
  };
}

function validExternalCalls(url, init) {
  if (url.startsWith("https://supabase.example.test/")) {
    assert.equal(init.headers.apikey, ENV.SUPABASE_SECRET_KEY);
    assert.equal(init.headers.authorization, undefined);
  }
  if (url.includes("siteverify")) {
    return response({ success: true, hostname: "example.pages.dev", action: "enquiry" });
  }
  if (url.endsWith("/rest/v1/rpc/consume_enquiry_ip_rate_limit")) {
    return response(true);
  }
  if (url.endsWith("/rest/v1/enquiries")) {
    assert.equal(init.method, "POST");
    assert.equal(init.headers.apikey, ENV.SUPABASE_SECRET_KEY);
    assert.equal(init.headers.authorization, undefined);
    return response({}, 201);
  }
  throw new Error(`Unexpected outbound request: ${url}`);
}

test("rejects requests without a same-origin Origin header", async () => {
  const req = makeRequest(makeForm(), { origin: "https://attacker.example" });
  const result = await onRequestPost({ request: req, env: ENV });
  assert.equal(result.status, 403);
});

test("fails closed on preview hosts before making any external request", async () => {
  const fetcher = mockFetch(() => {
    throw new Error("Preview enquiries must not contact production services");
  });
  try {
    const req = new Request("https://preview.example.pages.dev/api/enquiries", {
      method: "POST",
      headers: {
        origin: "https://preview.example.pages.dev",
        "cf-connecting-ip": "203.0.113.10",
      },
      body: makeForm(),
    });
    const result = await onRequestPost({ request: req, env: ENV });
    assert.equal(result.status, 503);
    assert.equal(fetcher.calls.length, 0);
  } finally {
    fetcher.restore();
  }
});

test("rejects oversized request bodies before parsing multipart form data", async () => {
  const req = makeRequest(makeForm(), {
    "content-length": String(10 * 1024 * 1024 + 64 * 1024 + 1),
  });
  const result = await onRequestPost({ request: req, env: ENV });
  assert.equal(result.status, 413);
});

test("rejects oversized streaming bodies even without Content-Length", async () => {
  const body = "x".repeat(10 * 1024 * 1024 + 64 * 1024 + 1);
  const req = new Request("https://example.pages.dev/api/enquiries", {
    method: "POST",
    headers: {
      origin: "https://example.pages.dev",
      "cf-connecting-ip": "203.0.113.10",
      "content-type": "multipart/form-data; boundary=not-parsed",
    },
    body,
  });
  assert.equal(req.headers.has("content-length"), false);
  const result = await onRequestPost({ request: req, env: ENV });
  assert.equal(result.status, 413);
});

test("fails closed when server secrets are not configured", async () => {
  const req = makeRequest(makeForm());
  const result = await onRequestPost({ request: req, env: { SUPABASE_URL: ENV.SUPABASE_URL, PRODUCTION_HOST: ENV.PRODUCTION_HOST } });
  assert.equal(result.status, 503);
});

test("server-side honeypot quietly accepts but does not persist spam", async () => {
  const fetcher = mockFetch(() => {
    throw new Error("Honeypot requests must not call external services");
  });
  try {
    const req = makeRequest(makeForm({ company_website: "spam.example" }));
    const result = await onRequestPost({ request: req, env: ENV });
    assert.equal(result.status, 201);
    assert.equal(fetcher.calls.length, 0);
  } finally {
    fetcher.restore();
  }
});

test("rejects malformed enquiry fields before contacting external services", async () => {
  const fetcher = mockFetch(() => {
    throw new Error("Invalid requests must not call external services");
  });
  try {
    const req = makeRequest(makeForm({ email: "not-an-email" }));
    const result = await onRequestPost({ request: req, env: ENV });
    assert.equal(result.status, 400);
    assert.equal(fetcher.calls.length, 0);
  } finally {
    fetcher.restore();
  }
});

test("verifies Turnstile and persists a valid enquiry through the server endpoint", async () => {
  const fetcher = mockFetch(validExternalCalls);
  try {
    const req = makeRequest(makeForm());
    const result = await onRequestPost({ request: req, env: ENV });
    assert.equal(result.status, 201);
    assert.deepEqual(await result.json(), { ok: true });
    assert.equal(fetcher.calls.length, 3);
    assert.match(fetcher.calls[0].url, /siteverify/);
    assert.match(fetcher.calls[1].url, /consume_enquiry_ip_rate_limit/);
    assert.match(fetcher.calls[2].url, /\/rest\/v1\/enquiries$/);
  } finally {
    fetcher.restore();
  }
});

test("keeps a saved enquiry successful when the optional Resend notification fails", async () => {
  const env = {
    ...ENV,
    RESEND_NOTIFICATIONS_ENABLED: "true",
    RESEND_API_KEY: "test-resend-key",
    ENQUIRY_NOTIFICATION_FROM: "Fresh Culture <verified@example.test>",
    ENQUIRY_NOTIFICATION_TO: "freshcultureenterprises@gmail.com",
  };
  const originalError = console.error;
  const loggedErrors = [];
  console.error = (...args) => loggedErrors.push(args);
  const fetcher = mockFetch((url, init) => {
    if (url.includes("siteverify")) {
      return response({ success: true, hostname: "example.pages.dev", action: "enquiry" });
    }
    if (url.endsWith("/rest/v1/rpc/consume_enquiry_ip_rate_limit")) return response(true);
    if (url.endsWith("/rest/v1/enquiries")) return response({}, 201);
    if (url === "https://api.resend.com/emails") {
      assert.equal(init.method, "POST");
      assert.equal(init.headers.authorization, "Bearer test-resend-key");
      const payload = JSON.parse(init.body);
      assert.deepEqual(payload.to, ["freshcultureenterprises@gmail.com"]);
      assert.equal(payload.from, env.ENQUIRY_NOTIFICATION_FROM);
      return response({ message: "simulated Resend failure" }, 500);
    }
    throw new Error(`Unexpected outbound request: ${url}`);
  });
  try {
    const req = makeRequest(makeForm());
    const result = await onRequestPost({ request: req, env });
    assert.equal(result.status, 201);
    assert.deepEqual(await result.json(), { ok: true });
    assert.equal(fetcher.calls.at(-1).url, "https://api.resend.com/emails");
    assert.deepEqual(loggedErrors, [["Optional enquiry notification failed", { status: 500 }]]);
  } finally {
    fetcher.restore();
    console.error = originalError;
  }
});

test("rejects requests after the per-IP hourly limit", async () => {
  const fetcher = mockFetch((url) => {
    if (url.includes("siteverify")) {
      return response({ success: true, hostname: "example.pages.dev", action: "enquiry" });
    }
    if (url.endsWith("/rest/v1/rpc/consume_enquiry_ip_rate_limit")) return response(false);
    throw new Error("Rate-limited requests must not insert enquiries");
  });
  try {
    const req = makeRequest(makeForm());
    const result = await onRequestPost({ request: req, env: ENV });
    assert.equal(result.status, 429);
    assert.equal(fetcher.calls.length, 2);
  } finally {
    fetcher.restore();
  }
});

test("rejects files whose MIME type does not match their file signature", async () => {
  const fetcher = mockFetch(() => {
    throw new Error("Invalid attachments must not call external services");
  });
  try {
    const file = new File(["not a PDF"], "fake.pdf", { type: "application/pdf" });
    const req = makeRequest(makeForm({}, file));
    const result = await onRequestPost({ request: req, env: ENV });
    assert.equal(result.status, 400);
    assert.equal(fetcher.calls.length, 0);
  } finally {
    fetcher.restore();
  }
});

test("removes an uploaded attachment when the enquiry insert is rate limited", async () => {
  const fetcher = mockFetch((url, init) => {
    if (url.includes("siteverify")) {
      return response({ success: true, hostname: "example.pages.dev", action: "enquiry" });
    }
    if (url.endsWith("/rest/v1/rpc/consume_enquiry_ip_rate_limit")) return response(true);
    if (url.includes("/storage/v1/object/enquiry-attachments/")) {
      return init.method === "DELETE" ? response({}, 200) : response({}, 200);
    }
    if (url.endsWith("/rest/v1/enquiries")) return response({ code: "P0001" }, 400);
    throw new Error(`Unexpected outbound request: ${url}`);
  });
  try {
    const pdf = new File(["%PDF-1.7 test attachment"], "brief.pdf", { type: "application/pdf" });
    const req = makeRequest(makeForm({}, pdf));
    const result = await onRequestPost({ request: req, env: ENV });
    assert.equal(result.status, 429);
    const storageCalls = fetcher.calls.filter((call) => call.url.includes("/storage/v1/object/enquiry-attachments/"));
    assert.equal(storageCalls.length, 2);
    assert.equal(storageCalls[0].init.method, "POST");
    assert.equal(storageCalls[1].init.method, "DELETE");
  } finally {
    fetcher.restore();
  }
});
