import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

function safeEqual(left: string, right: string): boolean {
  const a = new TextEncoder().encode(left);
  const b = new TextEncoder().encode(right);
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let index = 0; index < a.length; index++) difference |= a[index] ^ b[index];
  return difference === 0;
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);

  const expectedSecret = Deno.env.get("INBOUND_EMAIL_WORKER_SECRET");
  const suppliedSecret = req.headers.get("X-Inbound-Email-Secret") ?? "";
  if (!expectedSecret || !safeEqual(suppliedSecret, expectedSecret)) {
    return json({ error: "Unauthorised inbound email source." }, 401);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceKey) return json({ error: "Inbound email storage is not configured." }, 503);

  const rawBody = await req.text();
  if (rawBody.length > 512_000) return json({ error: "Email payload is too large." }, 413);

  let email: any;
  try { email = JSON.parse(rawBody); } catch { return json({ error: "Invalid JSON payload." }, 400); }

  const recipient = typeof email?.to_email === "string" ? email.to_email.trim().toLowerCase() : "";
  const sender = typeof email?.from_email === "string" ? email.from_email.trim().toLowerCase() : "";
  const emailId = typeof email?.email_id === "string" ? email.email_id : "";
  if (!/^proposal-[0-9a-f-]{36}@freshcultureenterprises\.com\.ng$/i.test(recipient)) {
    return json({ received: true, ignored: true });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(sender) || sender.length > 254 || !emailId || emailId.length > 254) {
    return json({ error: "Invalid email metadata." }, 422);
  }

  const adminClient = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
  const { data: proposal, error: proposalError } = await adminClient
    .from("client_proposals")
    .select("id")
    .eq("reply_to_email", recipient)
    .maybeSingle();
  if (proposalError) {
    console.error("Could not resolve the proposal reply address.", proposalError.code);
    return json({ error: "Could not resolve the proposal." }, 500);
  }
  if (!proposal) return json({ received: true, ignored: true });

  const attachments = Array.isArray(email.attachments)
    ? email.attachments.slice(0, 30).map((item: any) => ({
        id: null,
        filename: typeof item?.filename === "string" ? item.filename.slice(0, 255) : "attachment",
        content_type: typeof item?.content_type === "string" ? item.content_type.slice(0, 120) : null,
        size: Number.isFinite(Number(item?.size)) ? Number(item.size) : null,
      }))
    : [];

  const receivedAt = typeof email.received_at === "string" && !Number.isNaN(Date.parse(email.received_at))
    ? new Date(email.received_at).toISOString()
    : new Date().toISOString();

  const { error: insertError } = await adminClient.from("client_proposal_replies").insert({
    proposal_id: proposal.id,
    provider_email_id: `cloudflare:${emailId}`,
    message_id: typeof email.message_id === "string" ? email.message_id.slice(0, 998) : null,
    from_email: sender,
    to_email: recipient,
    subject: typeof email.subject === "string" ? email.subject.slice(0, 998) : null,
    text_body: typeof email.text_body === "string" ? email.text_body.slice(0, 100000) : null,
    html_body: typeof email.html_body === "string" ? email.html_body.slice(0, 200000) : null,
    attachments,
    received_at: receivedAt,
  });
  if (insertError?.code === "23505") return json({ received: true, duplicate: true });
  if (insertError) {
    console.error("Could not save the proposal reply.", insertError.code);
    return json({ error: "Could not save the proposal reply." }, 500);
  }

  const { error: eventError } = await adminClient.from("client_proposal_events").insert({
    proposal_id: proposal.id,
    event_type: "received",
    recipient_email: sender,
    provider_message_id: `cloudflare:${emailId}`,
    error_message: null,
    created_by: null,
    created_at: receivedAt,
  });
  if (eventError) console.error("Reply saved but its history event failed.", eventError.code);

  return json({ received: true, proposalId: proposal.id });
});
