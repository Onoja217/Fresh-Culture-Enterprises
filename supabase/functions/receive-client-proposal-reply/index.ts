import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

function decodeBase64(value: string): Uint8Array {
  const binary = atob(value);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) mismatch |= a[i] ^ b[i];
  return mismatch === 0;
}

async function verifySvix(req: Request, rawBody: string, secret: string): Promise<boolean> {
  const id = req.headers.get("svix-id");
  const timestamp = req.headers.get("svix-timestamp");
  const signatures = req.headers.get("svix-signature");
  if (!id || !timestamp || !signatures || !secret.startsWith("whsec_")) return false;

  const timestampNumber = Number(timestamp);
  if (!Number.isFinite(timestampNumber) || Math.abs(Date.now() / 1000 - timestampNumber) > 300) return false;

  const key = await crypto.subtle.importKey(
    "raw",
    decodeBase64(secret.slice("whsec_".length)),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signed = new TextEncoder().encode(`${id}.${timestamp}.${rawBody}`);
  const expected = new Uint8Array(await crypto.subtle.sign("HMAC", key, signed));
  const expectedBase64 = btoa(String.fromCharCode(...expected));
  return signatures.split(" ").some((part) => {
    const [version, signature] = part.split(",", 2);
    if (version !== "v1" || !signature) return false;
    return constantTimeEqual(new TextEncoder().encode(signature), new TextEncoder().encode(expectedBase64));
  });
}

function normaliseAddress(value: unknown): string {
  if (typeof value !== "string") return "";
  const match = value.match(/<([^<>]+)>/);
  return (match?.[1] ?? value).trim().toLowerCase();
}
function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[char] ?? char));
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);

  const resendKey = Deno.env.get("RESEND_API_KEY");
  const webhookSecret = Deno.env.get("RESEND_WEBHOOK_SECRET");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const notificationEmail = Deno.env.get("PROPOSAL_REPLY_NOTIFICATION_EMAIL") ?? "freshcultureenterprises@gmail.com";
  if (!resendKey || !webhookSecret || !supabaseUrl || !serviceKey) {
    console.error("Inbound proposal email handler is missing server configuration.");
    return json({ error: "Inbound email processing is not configured." }, 503);
  }

  const rawBody = await req.text();
  if (rawBody.length > 256_000) return json({ error: "Webhook payload is too large." }, 413);
  if (!await verifySvix(req, rawBody, webhookSecret)) return json({ error: "Invalid webhook signature." }, 401);

  let event: any;
  try { event = JSON.parse(rawBody); } catch { return json({ error: "Invalid JSON payload." }, 400); }
  if (event?.type !== "email.received") return json({ received: true, ignored: true });

  const emailId = event?.data?.email_id;
  const toAddresses = Array.isArray(event?.data?.to) ? event.data.to.map(normaliseAddress) : [];
  const replyAddress = toAddresses.find((address: string) =>
    /^proposal-[0-9a-f-]{36}@replies\.freshcultureenterprises\.com\.ng$/i.test(address)
  );
  if (typeof emailId !== "string" || !replyAddress) return json({ received: true, ignored: true });

  const adminClient = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
  const { data: proposal, error: proposalError } = await adminClient
    .from("client_proposals").select("id, client_name, client_email, title")
    .eq("reply_to_email", replyAddress).maybeSingle();
  if (proposalError) {
    console.error("Could not resolve inbound proposal recipient.");
    return json({ error: "Could not resolve proposal." }, 500);
  }
  if (!proposal) return json({ received: true, ignored: true });

  // Resend's webhook contains metadata only. Retrieve the full message separately.
  const fetchResponse = await fetch(`https://api.resend.com/emails/receiving/${encodeURIComponent(emailId)}`, {
    headers: { Authorization: `Bearer ${resendKey}` },
  });
  if (!fetchResponse.ok) {
    console.error("Resend could not return the received email.", fetchResponse.status);
    return json({ error: "Could not retrieve the received email." }, 502);
  }
  const fetched = await fetchResponse.json();
  const email = fetched?.data ?? fetched;
  const fromEmail = normaliseAddress(email?.from ?? event?.data?.from);
  const toEmail = replyAddress;
  if (!fromEmail || fromEmail.length > 254) return json({ error: "Invalid sender address." }, 422);

  const attachments = Array.isArray(email?.attachments)
    ? email.attachments.map((item: any) => ({
        id: typeof item?.id === "string" ? item.id : null,
        filename: typeof item?.filename === "string" ? item.filename.slice(0, 255) : "attachment",
        content_type: typeof item?.content_type === "string" ? item.content_type.slice(0, 120) : null,
        size: Number.isFinite(Number(item?.size)) ? Number(item.size) : null,
      }))
    : [];

  const receivedAt = typeof event?.created_at === "string" ? event.created_at : new Date().toISOString();
  const { error: insertError } = await adminClient.from("client_proposal_replies").insert({
    proposal_id: proposal.id,
    provider_email_id: emailId,
    message_id: typeof email?.message_id === "string" ? email.message_id : null,
    from_email: fromEmail,
    to_email: toEmail,
    subject: typeof email?.subject === "string" ? email.subject.slice(0, 998) : null,
    text_body: typeof email?.text === "string" ? email.text.slice(0, 100000) : null,
    html_body: typeof email?.html === "string" ? email.html.slice(0, 200000) : null,
    attachments,
    received_at: receivedAt,
  });
  // Resend retries webhook delivery; the provider email ID makes processing idempotent.
  if (insertError?.code === "23505") return json({ received: true, duplicate: true });
  if (insertError) {
    console.error("Could not store inbound proposal reply.", insertError.code);
    return json({ error: "Could not store the received reply." }, 500);
  }

  const { error: eventError } = await adminClient.from("client_proposal_events").insert({
    proposal_id: proposal.id,
    event_type: "received",
    recipient_email: fromEmail,
    provider_message_id: emailId,
    error_message: null,
    created_by: null,
    created_at: receivedAt,
  });
  if (eventError) console.error("Reply stored but its proposal event could not be recorded.", eventError.code);

  const subject = typeof email?.subject === "string" ? email.subject : "Client reply";
  const bodyText = typeof email?.text === "string" ? email.text : "(No plain-text body was provided.)";
  const notify = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: "Fresh Culture Replies <info@freshcultureenterprises.com.ng>",
      to: [notificationEmail],
      subject: `Client reply: ${proposal.title ?? "Proposal"}`,
      html: `<p>A client has replied to a proposal.</p><p><strong>Client:</strong> ${escapeHtml(proposal.client_name ?? "Client")} (${escapeHtml(fromEmail)})</p><p><strong>Proposal:</strong> ${escapeHtml(proposal.title ?? "Untitled")}</p><p><strong>Subject:</strong> ${escapeHtml(subject)}</p><pre style="white-space:pre-wrap;font:inherit">${escapeHtml(bodyText.slice(0, 12000))}</pre><p>Sign in to the Fresh Culture admin dashboard to view the conversation.</p>`,
    }),
  });
  if (!notify.ok) console.error("Reply was stored, but the notification email could not be sent.", notify.status);

  return json({ received: true, proposalId: proposal.id });
});
