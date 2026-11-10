import { supabase } from "../lib/supabase";

export interface ClientProposal {
  id: string;
  client_name: string | null;
  client_email: string | null;
  title: string | null;
  introduction: string | null;
  scope: string | null;
  amount: number | null;
  currency: "NGN" | "USD" | "GBP" | "EUR";
  additional_notes: string | null;
  document_path: string | null;
  status: "draft" | "sent" | "failed";
  resend_count: number;
  last_sent_at: string | null;
  last_error: string | null;
  reply_to_email?: string | null;
  reply_count: number;
  latest_reply_at: string | null;
  created_at: string;
}
export interface ProposalEvent {
  id: string;
  event_type: "sent" | "failed" | "received";
  recipient_email: string;
  provider_message_id: string | null;
  error_message: string | null;
  created_at: string;
}
export interface ProposalReply {
  id: string;
  from_email: string;
  to_email: string;
  subject: string | null;
  text_body: string | null;
  attachments: Array<{ id: string | null; filename: string; content_type: string | null; size: number | null }>;
  received_at: string;
}
export interface ClientProposalInput {
  client_name: string | null;
  client_email: string | null;
  title: string | null;
  introduction: string | null;
  scope: string | null;
  amount: number | null;
  currency: ClientProposal["currency"];
  additional_notes: string | null;
}
const COLUMNS = "id, client_name, client_email, title, introduction, scope, amount, currency, additional_notes, document_path, status, resend_count, last_sent_at, last_error, reply_to_email, created_at";

export async function listClientProposals(): Promise<ClientProposal[]> {
  const [{ data: proposals, error: proposalError }, { data: replies, error: replyError }] = await Promise.all([
    supabase.from("client_proposals").select(COLUMNS).order("created_at", { ascending: false }),
    supabase.from("client_proposal_replies").select("proposal_id, received_at").order("received_at", { ascending: false }),
  ]);
  if (proposalError) throw new Error("We could not load client proposals.");
  if (replyError) throw new Error("We could not load proposal reply summaries. Check administrator access and refresh the page.");

  const replySummaries = new Map<string, { count: number; latestReplyAt: string | null }>();
  for (const reply of replies ?? []) {
    const current = replySummaries.get(reply.proposal_id) ?? { count: 0, latestReplyAt: null };
    current.count += 1;
    current.latestReplyAt ??= reply.received_at;
    replySummaries.set(reply.proposal_id, current);
  }

  return (proposals ?? []).map((proposal) => {
    const summary = replySummaries.get(proposal.id);
    return {
      ...proposal,
      reply_count: summary?.count ?? 0,
      latest_reply_at: summary?.latestReplyAt ?? null,
    };
  }) as ClientProposal[];
}
export async function listProposalEvents(proposalId: string): Promise<ProposalEvent[]> {
  const { data, error } = await supabase.from("client_proposal_events")
    .select("id, event_type, recipient_email, provider_message_id, error_message, created_at")
    .eq("proposal_id", proposalId).order("created_at", { ascending: false }).limit(20);
  if (error) throw new Error("We could not load the proposal email history.");
  return (data ?? []) as ProposalEvent[];
}
export async function listProposalReplies(proposalId: string): Promise<ProposalReply[]> {
  const { data, error } = await supabase.from("client_proposal_replies")
    .select("id, from_email, to_email, subject, text_body, attachments, received_at")
    .eq("proposal_id", proposalId).order("received_at", { ascending: false }).limit(50);
  if (error) throw new Error("We could not load client replies.");
  return (data ?? []) as ProposalReply[];
}
export async function createClientProposal(input: ClientProposalInput, pdf?: File): Promise<void> {
  if (pdf && (pdf.type !== "application/pdf" || pdf.size > 10 * 1024 * 1024)) {
    throw new Error("Attach a PDF file no larger than 10 MB.");
  }
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error("Please sign in again before saving a proposal.");
  const path = pdf ? `${auth.user.id}/${crypto.randomUUID()}.pdf` : null;
  if (pdf && path) {
    const { error: uploadError } = await supabase.storage.from("client-proposals").upload(path, pdf, {
      contentType: "application/pdf", upsert: false,
    });
    if (uploadError) throw new Error("The PDF could not be uploaded. Check the file and try again.");
  }
  const { error } = await supabase.from("client_proposals").insert({
    ...input, document_path: path, created_by: auth.user.id,
  });
  if (error) {
    if (path) await supabase.storage.from("client-proposals").remove([path]);
    throw new Error("The proposal could not be saved.");
  }
}
export async function updateClientProposal(proposalId: string, input: ClientProposalInput, pdf?: File): Promise<void> {
  if (pdf && (pdf.type !== "application/pdf" || pdf.size > 10 * 1024 * 1024)) {
    throw new Error("Attach a PDF file no larger than 10 MB.");
  }
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error("Please sign in again before updating a proposal.");
  const { data: current, error: currentError } = await supabase.from("client_proposals")
    .select("document_path, status").eq("id", proposalId).single();
  if (currentError || !current) throw new Error("The proposal could not be found.");
  if (current.status === "sent") throw new Error("Sent proposals cannot be edited. Create a new proposal to make changes.");

  let newPath: string | null = current.document_path;
  if (pdf) {
    newPath = `${auth.user.id}/${crypto.randomUUID()}.pdf`;
    const { error: uploadError } = await supabase.storage.from("client-proposals").upload(newPath, pdf, {
      contentType: "application/pdf", upsert: false,
    });
    if (uploadError) throw new Error("The PDF could not be uploaded. Check the file and try again.");
  }

  const update = {
    ...input,
    ...(pdf ? { document_path: newPath } : {}),
    updated_at: new Date().toISOString(),
  };
  const { error } = await supabase.from("client_proposals").update(update).eq("id", proposalId);
  if (error) {
    if (pdf && newPath) await supabase.storage.from("client-proposals").remove([newPath]);
    throw new Error("The proposal could not be updated.");
  }
  if (pdf && current.document_path) {
    await supabase.storage.from("client-proposals").remove([current.document_path]);
  }
}
export async function deleteClientProposal(proposalId: string): Promise<{ storageCleanupFailed: boolean }> {
  const { data: current, error: lookupError } = await supabase.from("client_proposals")
    .select("document_path").eq("id", proposalId).single();
  if (lookupError || !current) throw new Error("The proposal could not be found.");

  const { error: deleteError } = await supabase.from("client_proposals").delete().eq("id", proposalId);
  if (deleteError) throw new Error("The proposal could not be deleted.");

  if (!current.document_path) return { storageCleanupFailed: false };
  const { error: storageError } = await supabase.storage.from("client-proposals").remove([current.document_path]);
  return { storageCleanupFailed: Boolean(storageError) };
}

export async function sendClientProposal(proposalId: string): Promise<void> {
  const { data, error } = await supabase.functions.invoke("send-client-proposal", {
    body: { proposalId },
  });
  if (error) {
    const context = (error as { context?: { json?: () => Promise<{ error?: string }> } }).context;
    const payload = await context?.json?.().catch(() => null);
    throw new Error(payload?.error || "The proposal email could not be sent. Please try again.");
  }
  if (data?.error) throw new Error(data.error);
}
