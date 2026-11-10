import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": Deno.env.get("SITE_ORIGIN") ?? "https://freshcultureenterprises.com.ng",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
}[char] ?? char));
const formatAmount = (amount: number | null, currency: string) =>
  amount === null ? "" : new Intl.NumberFormat("en-NG", { style: "currency", currency }).format(amount);

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed." }, 405);

  const authorization = req.headers.get("Authorization");
  const token = authorization?.replace(/^Bearer\s+/i, "");
  if (!token) return json({ error: "Authentication required." }, 401);

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const resendKey = Deno.env.get("RESEND_API_KEY");
  if (!supabaseUrl || !anonKey || !serviceKey || !resendKey) {
    console.error("Proposal email function is missing required server configuration.");
    return json({ error: "Proposal email is not configured yet. Please contact the administrator." }, 503);
  }

  const authClient = createClient(supabaseUrl, anonKey, { auth: { persistSession: false } });
  const { data: userData, error: userError } = await authClient.auth.getUser(token);
  if (userError || !userData.user) return json({ error: "Your session is invalid. Please sign in again." }, 401);

  const adminClient = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false } });
  const { data: admin, error: adminError } = await adminClient
    .from("admin_users").select("user_id").eq("user_id", userData.user.id).maybeSingle();
  if (adminError || !admin) return json({ error: "You are not authorised to send proposals." }, 403);

  let proposalId = "";
  try {
    const payload = await req.json();
    proposalId = typeof payload?.proposalId === "string" ? payload.proposalId : "";
    if (!/^[0-9a-f-]{36}$/i.test(proposalId)) return json({ error: "A valid proposal is required." }, 400);
  } catch {
    return json({ error: "Invalid request body." }, 400);
  }

  const { data: proposal, error: proposalError } = await adminClient
    .from("client_proposals").select("*").eq("id", proposalId).maybeSingle();
  if (proposalError || !proposal) return json({ error: "Proposal not found." }, 404);

  const requiredText: Array<[string, unknown, number]> = [
    ["client name", proposal.client_name, 2],
    ["client email", proposal.client_email, 5],
    ["proposal title", proposal.title, 3],
    ["email introduction", proposal.introduction, 10],
    ["scope summary", proposal.scope, 10],
  ];
  const missing = requiredText.find(([field, value, min]) =>
    typeof value !== "string" || value.trim().length < min
  );
  if (missing) return json({ error: `Complete the ${missing[0]} before sending this proposal.` }, 422);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(proposal.client_email)) {
    return json({ error: "Enter a valid client email address before sending." }, 422);
  }
  if (typeof proposal.document_path !== "string" || !proposal.document_path.trim()) {
    return json({ error: "Attach the proposal PDF before sending this proposal." }, 422);
  }

  const { data: pdf, error: fileError } = await adminClient.storage
    .from("client-proposals").download(proposal.document_path);
  if (fileError || !pdf) return json({ error: "The proposal PDF could not be retrieved." }, 422);
  if (pdf.size > 10 * 1024 * 1024 || pdf.type !== "application/pdf") {
    return json({ error: "The attached file must be a PDF no larger than 10 MB." }, 422);
  }

  const bytes = new Uint8Array(await pdf.arrayBuffer());
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  }
  const attachment = btoa(binary);
  const amount = formatAmount(proposal.amount === null ? null : Number(proposal.amount), proposal.currency);
  // A dedicated alias lets the inbound webhook link replies to this proposal.
  // Configure the replies.freshcultureenterprises.com.ng domain in Resend before
  // enabling production reply delivery.
  const replyTo = `proposal-${proposal.id}@replies.freshcultureenterprises.com.ng`;
  const { error: replyAddressError } = await adminClient
    .from("client_proposals")
    .update({ reply_to_email: replyTo })
    .eq("id", proposalId);
  if (replyAddressError) {
    console.error("Could not persist proposal reply address.");
    return json({ error: "The proposal reply address could not be configured." }, 500);
  }
  const subject = `Proposal: ${proposal.title}`;
  const html = `<!doctype html><html><body style="margin:0;background:#f5f6f8;font-family:Arial,sans-serif;color:#202938">
    <div style="max-width:640px;margin:32px auto;background:#fff;border-radius:12px;overflow:hidden">
      <div style="padding:22px 32px;background:#fff;text-align:center"><img src="https://freshcultureenterprises.com.ng/WhatsApp%20Image%202026-11-08%20at%206.49.54%20AM.jpeg?v=20261109-brand" alt="Fresh Culture Enterprises — Building Today for a Better Tomorrow" width="260" style="display:block;width:100%;max-width:260px;height:auto;margin:0 auto;border:0" /></div>
      <div style="background:#142b45;padding:24px 32px;color:#fff"><h1 style="margin:0;font-size:24px">Your proposal is ready</h1></div>
      <div style="padding:32px"><p>Hello ${escapeHtml(proposal.client_name)},</p>
      <h2 style="font-size:20px">${escapeHtml(proposal.title)}</h2>
      <p style="line-height:1.7;white-space:pre-wrap">${escapeHtml(proposal.introduction)}</p>
      <h3 style="font-size:15px">Proposed scope</h3><p style="line-height:1.7;white-space:pre-wrap">${escapeHtml(proposal.scope)}</p>
      ${amount ? `<p style="padding:14px;background:#f5f6f8;border-radius:8px"><strong>Proposed amount:</strong> ${escapeHtml(amount)}</p>` : ""}
      ${proposal.additional_notes ? `<h3 style="font-size:15px">Additional notes</h3><p style="line-height:1.7;white-space:pre-wrap">${escapeHtml(proposal.additional_notes)}</p>` : ""}
      <p style="line-height:1.7">The detailed proposal is attached as a PDF. Please contact us if you have any questions or would like to discuss the next steps.</p>
      <p style="margin-top:28px">Kind regards,<br><strong>Fresh Culture Enterprises</strong><br><a href="mailto:info@freshcultureenterprises.com.ng">info@freshcultureenterprises.com.ng</a></p></div>
      <div style="padding:18px 32px;background:#f5f6f8;color:#6b7280;font-size:12px">This proposal was prepared for ${escapeHtml(proposal.client_name)}.</div>
    </div></body></html>`;
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: "Fresh Culture Enterprises <info@freshcultureenterprises.com.ng>",
      to: [proposal.client_email],
      reply_to: replyTo,
      subject,
      html,
      attachments: [{ filename: `Fresh-Culture-Proposal-${proposal.id.slice(0, 8)}.pdf`, content: attachment }],
    }),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = typeof result?.message === "string" ? result.message.slice(0, 450) : "The email provider rejected the message.";
    await adminClient.from("client_proposals").update({ status: "failed", last_error: message, updated_at: new Date().toISOString() }).eq("id", proposalId);
    await adminClient.from("client_proposal_events").insert({
      proposal_id: proposalId, event_type: "failed", recipient_email: proposal.client_email,
      error_message: message, created_by: userData.user.id,
    });
    return json({ error: "The proposal could not be sent. " + message }, 502);
  }

  await adminClient.from("client_proposals").update({
    status: "sent", resend_count: Number(proposal.resend_count ?? 0) + 1,
    last_sent_at: new Date().toISOString(), last_error: null, updated_at: new Date().toISOString(),
  }).eq("id", proposalId);
  await adminClient.from("client_proposal_events").insert({
    proposal_id: proposalId, event_type: "sent", recipient_email: proposal.client_email,
    provider_message_id: typeof result?.id === "string" ? result.id : null, created_by: userData.user.id,
  });
  return json({ ok: true, messageId: result?.id ?? null });
});
