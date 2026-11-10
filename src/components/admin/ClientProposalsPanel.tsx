import { useState, type FormEvent } from "react";
import { FileText, Loader as Loader2, MessageSquare, Pencil, RefreshCw, Send, Trash2 } from "lucide-react";
import LoadingScreen from "../LoadingScreen";
import FormField from "../forms/FormField";
import { useAsyncData } from "../../hooks/useAsyncData";
import { createClientProposal, updateClientProposal, listClientProposals, listProposalEvents, listProposalReplies, sendClientProposal, deleteClientProposal, type ClientProposal, type ClientProposalInput } from "../../services/clientProposals";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const inputClass = "input";

export default function ClientProposalsPanel() {
  const { data, loading, error, reload } = useAsyncData(listClientProposals, []);
  const [showForm, setShowForm] = useState(false);
  const [editingProposal, setEditingProposal] = useState<ClientProposal | null>(null);
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [history, setHistory] = useState<{ proposal: ClientProposal; events: Awaited<ReturnType<typeof listProposalEvents>>; replies: Awaited<ReturnType<typeof listProposalReplies>> } | null>(null);
  const proposals = data ?? [];

  const send = async (proposal: ClientProposal) => {
    const verb = proposal.status === "sent" ? "Resend" : "Send";
    if (!proposal.client_name?.trim() || !EMAIL_PATTERN.test(proposal.client_email?.trim() ?? "") || (proposal.title?.trim().length ?? 0) < 3 || (proposal.introduction?.trim().length ?? 0) < 10 || (proposal.scope?.trim().length ?? 0) < 10 || !proposal.document_path) {
      setActionError("Complete the client details, proposal title, email introduction, scope summary, and attach a PDF before sending.");
      return;
    }
    if (!window.confirm(`${verb} “${proposal.title}” to ${proposal.client_email}?`)) return;
    setSendingId(proposal.id);
    setActionError(null);
    try {
      await sendClientProposal(proposal.id);
      reload();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "The proposal could not be sent.");
      reload();
    } finally {
      setSendingId(null);
    }
  };

  const removeProposal = async (proposal: ClientProposal) => {
    const label = proposal.title?.trim() || "this proposal";
    if (!window.confirm(`Permanently delete “${label}”? Its saved PDF and email history will also be removed. This cannot be undone.`)) return;
    setDeletingId(proposal.id);
    setActionError(null);
    try {
      const result = await deleteClientProposal(proposal.id);
      setActionError(result.storageCleanupFailed
        ? "The proposal was deleted, but its PDF could not be removed from storage. An administrator may need to clean up the file."
        : "Proposal deleted successfully.");
      setHistory((current) => current?.proposal.id === proposal.id ? null : current);
      reload();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "The proposal could not be deleted.");
    } finally {
      setDeletingId(null);
    }
  };

  const showHistory = async (proposal: ClientProposal) => {
    setActionError(null);
    try {
      const [events, replies] = await Promise.all([listProposalEvents(proposal.id), listProposalReplies(proposal.id)]);
      setHistory({ proposal, events, replies });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Could not load email history.");
    }
  };

  return (
    <section aria-labelledby="proposals-heading">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 id="proposals-heading" className="text-3xl">Client proposals</h1>
          <p className="mt-1 text-sm text-neutral-600">Prepare a proposal PDF and send it directly to a client from Fresh Culture.</p>
        </div>
        <div className="flex gap-2 self-start sm:self-auto">
          <button type="button" onClick={reload} className="btn-outline-navy px-3 py-2 text-sm" aria-label="Refresh proposals"><RefreshCw className="h-4 w-4" /></button>
          <button type="button" onClick={() => { setEditingProposal(null); setShowForm(true); }} className="btn-navy">Create proposal</button>
        </div>
      </div>
      <div className="mb-6 rounded-lg border border-neutral-200 bg-white px-4 py-3 text-sm text-neutral-600">
        Emails are sent from <strong className="text-neutral-900">info@freshcultureenterprises.com.ng</strong>. Each send or resend is recorded separately from website enquiries.
      </div>
      {actionError && <div role="alert" className="mb-5 rounded-md bg-error-50 px-4 py-3 text-sm font-medium text-error-700">{actionError}</div>}
      {loading && <LoadingScreen />}
      {!loading && error && <div role="alert" className="rounded-xl bg-error-50 p-6 text-center"><p className="font-medium text-error-700">{error}</p><button type="button" onClick={reload} className="btn-navy mt-4">Try again</button></div>}
      {!loading && !error && proposals.length === 0 && <div className="rounded-xl bg-white p-10 text-center text-neutral-600 shadow-sm"><FileText className="mx-auto mb-3 h-8 w-8 text-neutral-400" /><p>No proposals yet.</p><p className="mt-1 text-sm">Create a proposal to prepare your first client email.</p></div>}
      {!loading && proposals.length > 0 && (
        <div className="overflow-x-auto rounded-xl bg-white shadow-sm">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-neutral-200 bg-neutral-50 text-xs font-semibold uppercase tracking-wider text-neutral-500"><tr><th className="px-5 py-4">Created</th><th className="px-5 py-4">Client / proposal</th><th className="px-5 py-4">Status</th><th className="px-5 py-4">Last sent</th><th className="px-5 py-4">Actions</th></tr></thead>
            <tbody className="divide-y divide-neutral-100">
              {proposals.map((proposal) => (
                <tr key={proposal.id} className="align-top hover:bg-neutral-50">
                  <td className="whitespace-nowrap px-5 py-4 text-neutral-600">{new Date(proposal.created_at).toLocaleDateString()}</td>
                  <td className="px-5 py-4"><p className="font-semibold text-neutral-900">{proposal.client_name || "Client details pending"}</p><p className="mt-1 text-neutral-600">{proposal.client_email || "Email not added"}</p><p className="mt-2 font-medium text-primary-700">{proposal.title || "Untitled proposal"}</p>{proposal.reply_count > 0 && <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-secondary-700"><span className="inline-flex items-center gap-1 rounded-full bg-secondary-50 px-2 py-1 font-semibold"><MessageSquare className="h-3.5 w-3.5" />{proposal.reply_count} {proposal.reply_count === 1 ? "client reply" : "client replies"}</span>{proposal.latest_reply_at && <span className="text-neutral-500">Latest: {new Date(proposal.latest_reply_at).toLocaleString()}</span>}</div>}</td>
                  <td className="px-5 py-4"><span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${proposal.status === "sent" ? "bg-secondary-50 text-secondary-700" : proposal.status === "failed" ? "bg-error-50 text-error-700" : "bg-neutral-100 text-neutral-700"}`}>{proposal.status === "sent" ? "Sent" : proposal.status === "failed" ? "Failed" : "Draft"}</span>{proposal.resend_count > 1 && <p className="mt-2 text-xs text-neutral-500">Sent {proposal.resend_count} times</p>}{proposal.last_error && <p className="mt-2 max-w-[220px] text-xs text-error-700">{proposal.last_error}</p>}</td>
                  <td className="whitespace-nowrap px-5 py-4 text-neutral-600">{proposal.last_sent_at ? new Date(proposal.last_sent_at).toLocaleString() : "—"}</td>
                  <td className="px-5 py-4"><div className="flex flex-wrap gap-2"><button type="button" onClick={() => send(proposal)} disabled={sendingId === proposal.id} className="inline-flex items-center gap-2 rounded-md bg-primary-700 px-3 py-2 text-xs font-semibold text-white hover:bg-primary-800 disabled:opacity-60">{sendingId === proposal.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : proposal.status === "sent" ? <RefreshCw className="h-3.5 w-3.5" /> : <Send className="h-3.5 w-3.5" />}{sendingId === proposal.id ? "Sending" : proposal.status === "sent" ? "Resend" : "Send"}</button><button type="button" onClick={() => showHistory(proposal)} className="rounded-md px-3 py-2 text-xs font-semibold text-primary-700 hover:bg-primary-50">History</button>{proposal.status !== "sent" && <button type="button" onClick={() => { setEditingProposal(proposal); setShowForm(true); }} className="inline-flex items-center gap-1 rounded-md px-3 py-2 text-xs font-semibold text-primary-700 hover:bg-primary-50"><Pencil className="h-3.5 w-3.5" />Edit</button>}<button type="button" onClick={() => removeProposal(proposal)} disabled={deletingId === proposal.id || sendingId === proposal.id} className="inline-flex items-center gap-1 rounded-md px-3 py-2 text-xs font-semibold text-error-700 hover:bg-error-50 disabled:cursor-not-allowed disabled:opacity-60" aria-label={`Delete ${proposal.title || "proposal"}`}>{deletingId === proposal.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}{deletingId === proposal.id ? "Deleting" : "Delete"}</button></div></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {showForm && <ProposalForm proposal={editingProposal} onClose={() => { setShowForm(false); setEditingProposal(null); }} onSaved={() => { setShowForm(false); setEditingProposal(null); reload(); }} />}
      {history && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setHistory(null); }}><section role="dialog" aria-modal="true" aria-labelledby="proposal-history-heading" className="max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-xl bg-white p-6 shadow-xl"><div className="flex items-start justify-between gap-4"><div><h2 id="proposal-history-heading" className="text-xl font-semibold text-primary-800">Email history</h2><p className="mt-1 text-sm text-neutral-600">{history.proposal.title} · {history.proposal.client_email}</p></div><button type="button" onClick={() => setHistory(null)} className="rounded-md px-3 py-2 text-sm hover:bg-neutral-100">Close</button></div><ul className="mt-5 divide-y divide-neutral-100">{history.events.length === 0 && <li className="py-4 text-sm text-neutral-600">No email attempts recorded.</li>}{history.events.map((event) => <li key={event.id} className="py-4"><div className="flex items-center justify-between gap-3"><span className={`font-semibold ${event.event_type === "sent" ? "text-secondary-700" : event.event_type === "received" ? "text-primary-700" : "text-error-700"}`}>{event.event_type === "sent" ? "Proposal sent" : event.event_type === "received" ? "Client reply received" : "Send failed"}</span><time className="text-xs text-neutral-500">{new Date(event.created_at).toLocaleString()}</time></div>{event.error_message && <p className="mt-1 text-sm text-error-700">{event.error_message}</p>}{event.provider_message_id && <p className="mt-1 break-all text-xs text-neutral-500">Provider ID: {event.provider_message_id}</p>}</li>)}</ul>
        <div className="mt-6 border-t border-neutral-200 pt-5">
          <h3 className="text-lg font-semibold text-primary-800">Client replies</h3>
          {history.replies.length === 0 && <p className="mt-3 text-sm text-neutral-600">No replies have been received for this proposal yet.</p>}
          <ul className="mt-3 divide-y divide-neutral-100">
            {history.replies.map((reply) => <li key={reply.id} className="py-4">
              <div className="flex flex-wrap items-center justify-between gap-2"><p className="font-semibold text-neutral-900">{reply.from_email}</p><time className="text-xs text-neutral-500">{new Date(reply.received_at).toLocaleString()}</time></div>
              <p className="mt-1 text-sm font-medium text-primary-700">{reply.subject || "No subject"}</p>
              <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6 text-neutral-700">{reply.text_body || "No plain-text message body was provided. The original HTML message is retained securely."}</p>
              {reply.attachments.length > 0 && <div className="mt-3 rounded-md bg-neutral-50 p-3"><p className="text-xs font-semibold text-neutral-700">Attachments</p><ul className="mt-1 space-y-1">{reply.attachments.map((attachment, index) => <li key={attachment.id || index} className="text-xs text-neutral-600">{attachment.filename}{attachment.size ? ` · ${(attachment.size / 1024).toFixed(0)} KB` : ""}</li>)}</ul></div>}
            </li>)}
          </ul>
        </div>
        </section></div>}
    </section>
  );
}

function ProposalForm({ proposal, onClose, onSaved }: { proposal: ClientProposal | null; onClose: () => void; onSaved: () => void }) {
  const [values, setValues] = useState({ client_name: proposal?.client_name ?? "", client_email: proposal?.client_email ?? "", title: proposal?.title ?? "", introduction: proposal?.introduction ?? "", scope: proposal?.scope ?? "", amount: proposal?.amount?.toString() ?? "", currency: (proposal?.currency ?? "NGN") as ClientProposalInput["currency"], additional_notes: proposal?.additional_notes ?? "" });
  const [pdf, setPdf] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const update = (key: keyof typeof values, value: string) => setValues((previous) => ({ ...previous, [key]: value }));
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;

    const amount = values.amount.trim() ? Number(values.amount) : null;
    if (amount !== null && (!Number.isFinite(amount) || amount < 0)) { setError("Enter a valid non-negative amount."); return; }
    if (pdf && (pdf.type !== "application/pdf" || pdf.size > 10 * 1024 * 1024)) { setError("The attachment must be a PDF no larger than 10 MB."); return; }
    setSaving(true); setError(null);
    try {
      const input: ClientProposalInput = {
        client_name: values.client_name.trim() || null, client_email: values.client_email.trim() || null,
        title: values.title.trim() || null, introduction: values.introduction.trim() || null, scope: values.scope.trim() || null,
        amount, currency: values.currency, additional_notes: values.additional_notes.trim() || null,
      };
      if (proposal) await updateClientProposal(proposal.id, input, pdf ?? undefined);
      else await createClientProposal(input, pdf ?? undefined);
      onSaved();
    } catch (err) { setError(err instanceof Error ? err.message : "The proposal could not be saved."); }
    finally { setSaving(false); }
  };
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 sm:p-5"><section role="dialog" aria-modal="true" aria-labelledby="create-proposal-heading" className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-xl bg-white p-5 shadow-xl sm:p-7">
      <div className="mb-6"><h2 id="create-proposal-heading" className="text-2xl font-semibold text-primary-800">{proposal ? "Edit client proposal" : "Create client proposal"}</h2><p className="mt-1 text-sm text-neutral-600">Save partial drafts and return to complete the client details, email content, and PDF before sending.</p></div>
      {error && <div role="alert" className="mb-5 rounded-md bg-error-50 px-4 py-3 text-sm font-medium text-error-700">{error}</div>}
      <form onSubmit={submit} noValidate className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="proposal-client-name" label="Client name (optional)"><input id="proposal-client-name" className={inputClass} value={values.client_name} onChange={(e) => update("client_name", e.target.value)} /></FormField>
          <FormField id="proposal-client-email" label="Client email (optional)"><input id="proposal-client-email" type="email" className={inputClass} value={values.client_email} onChange={(e) => update("client_email", e.target.value)} /></FormField>
        </div>
        <FormField id="proposal-title" label="Proposal title (optional)"><input id="proposal-title" className={inputClass} value={values.title} onChange={(e) => update("title", e.target.value)} /></FormField>
        <FormField id="proposal-intro" label="Email introduction (optional)" hint="This appears in the email body."><textarea id="proposal-intro" rows={3} className={inputClass} value={values.introduction} onChange={(e) => update("introduction", e.target.value)} /></FormField>
        <FormField id="proposal-scope" label="Scope summary (optional)" hint="A readable summary included in the email."><textarea id="proposal-scope" rows={4} className={inputClass} value={values.scope} onChange={(e) => update("scope", e.target.value)} /></FormField>
        <div className="grid gap-4 sm:grid-cols-[1fr_140px]">
          <FormField id="proposal-amount" label="Proposed amount (optional)"><input id="proposal-amount" type="number" min="0" step="0.01" className={inputClass} value={values.amount} onChange={(e) => update("amount", e.target.value)} /></FormField>
          <FormField id="proposal-currency" label="Currency"><select id="proposal-currency" className={inputClass} value={values.currency} onChange={(e) => update("currency", e.target.value)}><option value="NGN">NGN</option><option value="USD">USD</option><option value="GBP">GBP</option><option value="EUR">EUR</option></select></FormField>
        </div>
        <FormField id="proposal-notes" label="Additional notes (optional)"><textarea id="proposal-notes" rows={2} className={inputClass} value={values.additional_notes} onChange={(e) => update("additional_notes", e.target.value)} /></FormField>
        <FormField id="proposal-pdf" label="Proposal PDF (optional)" hint={proposal?.document_path ? "A PDF is already attached. Choose another PDF to replace it." : "Optional while saving a draft. PDF only, maximum 10 MB; required before sending."}><input id="proposal-pdf" type="file" accept="application/pdf,.pdf" className="block w-full rounded-md border border-neutral-300 p-3 text-sm file:mr-3 file:rounded-md file:border-0 file:bg-neutral-100 file:px-3 file:py-2" onChange={(e) => setPdf(e.target.files?.[0] ?? null)} />{pdf && <span className="mt-1 block text-xs text-neutral-500">{pdf.name} · {(pdf.size / 1024 / 1024).toFixed(2)} MB</span>}{!pdf && proposal?.document_path && <span className="mt-1 block text-xs text-neutral-500">Existing PDF attached</span>}</FormField>
        <div className="flex flex-col-reverse gap-3 border-t border-neutral-100 pt-5 sm:flex-row sm:justify-end"><button type="button" onClick={onClose} className="btn-outline-navy">Cancel</button><button type="submit" disabled={saving} className="btn-navy">{saving && <Loader2 className="h-4 w-4 animate-spin" />} {saving ? "Saving proposal..." : proposal ? "Save changes" : "Save proposal"}</button></div>
      </form>
    </section></div>
  );
}
