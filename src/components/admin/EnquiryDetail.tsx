import { useState } from "react";
import { Download, Trash2 } from "lucide-react";
import Modal from "./Modal";
import { SERVICE_OPTIONS, CONTACT_METHOD_OPTIONS } from "../../lib/validation";
import { deleteEnquiry, getAttachmentUrl, updateEnquiryStatus } from "../../services/enquiries";
import { ENQUIRY_STATUS_OPTIONS, formatDateTime } from "./enquiryHelpers";
import type { Enquiry, EnquiryStatus } from "../../types/database";

interface EnquiryDetailProps {
  enquiry: Enquiry;
  onClose: () => void;
  onChanged: () => void;
}

export default function EnquiryDetail({ enquiry, onClose, onChanged }: EnquiryDetailProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<EnquiryStatus>(enquiry.status);

  const serviceLabel = SERVICE_OPTIONS.find((option) => option.value === enquiry.service_slug)?.label;
  const contactLabel = CONTACT_METHOD_OPTIONS.find((option) => option.value === enquiry.preferred_contact)?.label;

  const runAction = async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  };

  const changeStatus = (next: EnquiryStatus) =>
    runAction(async () => {
      await updateEnquiryStatus(enquiry.id, next);
      setStatus(next);
      onChanged();
    });

  const openAttachment = async () => {
    if (!enquiry.attachment_path) return;
    setBusy(true);
    setError(null);
    try {
      const url = await getAttachmentUrl(enquiry.attachment_path);
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (err) {
      setError(err instanceof Error ? err.message : "The attachment could not be opened.");
    } finally {
      setBusy(false);
    }
  };

  const remove = () => {
    if (!window.confirm("Delete this enquiry permanently? This cannot be undone.")) return;
    runAction(async () => {
      await deleteEnquiry(enquiry.id);
      onChanged();
      onClose();
    });
  };

  return (
    <Modal title={`${enquiry.kind === "quote" ? "Quote request" : "Contact message"} from ${enquiry.full_name}`} onClose={onClose} wide>
      <div className="space-y-6">
        {error && (
          <div role="alert" className="rounded-md bg-error-50 px-4 py-3 text-sm font-medium text-error-700">
            {error}
          </div>
        )}

        <dl className="grid gap-5 sm:grid-cols-2">
          <Detail label="Received" value={formatDateTime(enquiry.created_at)} />
          <Detail label="Type" value={enquiry.kind === "quote" ? "Quote request" : "Contact message"} />
          <Detail label="Email" value={enquiry.email} />
          <Detail label="Phone" value={enquiry.phone} />
          <Detail label="Preferred contact" value={contactLabel ?? enquiry.preferred_contact} />
          {serviceLabel && <Detail label="Service" value={serviceLabel} />}
          {enquiry.location && <Detail label="Project location" value={enquiry.location} />}
        </dl>

        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-neutral-500">Message</p>
          <p className="mt-2 whitespace-pre-line rounded-lg bg-neutral-50 p-4 text-sm leading-relaxed text-neutral-700">
            {enquiry.message}
          </p>
        </div>

        {enquiry.attachment_path && (
          <button type="button" onClick={openAttachment} disabled={busy} className="btn-outline-navy">
            <Download className="h-4 w-4" aria-hidden="true" />
            Open attachment
          </button>
        )}

        <div className="grid gap-4 border-t border-neutral-100 pt-6 sm:grid-cols-[1fr_auto] sm:items-end">
          <div>
            <label htmlFor="enquiry-status" className="label">
              Status
            </label>
            <select
              id="enquiry-status"
              className="input"
              value={status}
              disabled={busy}
              onChange={(event) => changeStatus(event.target.value as EnquiryStatus)}
            >
              {ENQUIRY_STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={remove}
            disabled={busy}
            className="inline-flex items-center justify-center gap-2 rounded-md px-4 py-3 text-sm font-semibold text-error-700 transition-colors hover:bg-error-50 disabled:opacity-60"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Delete
          </button>
        </div>
      </div>
    </Modal>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-[0.14em] text-neutral-500">{label}</dt>
      <dd className="mt-1 break-words text-sm font-medium text-neutral-800">{value}</dd>
    </div>
  );
}
