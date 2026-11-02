import { useState } from "react";
import { RefreshCw } from "lucide-react";
import LoadingScreen from "../LoadingScreen";
import EnquiryDetail from "./EnquiryDetail";
import { ENQUIRY_STATUS_OPTIONS, formatDateTime } from "./enquiryHelpers";
import { useAsyncData } from "../../hooks/useAsyncData";
import { listEnquiries } from "../../services/enquiries";
import { SERVICE_OPTIONS } from "../../lib/validation";
import type { Enquiry, EnquiryStatus } from "../../types/database";

type Filter = "all" | EnquiryStatus;

export default function EnquiriesPanel() {
  const { data, loading, error, reload } = useAsyncData(listEnquiries, []);
  const [filter, setFilter] = useState<Filter>("all");
  const [selected, setSelected] = useState<Enquiry | null>(null);

  const enquiries = data ?? [];
  const visible = filter === "all" ? enquiries : enquiries.filter((item) => item.status === filter);
  const counts = (status: EnquiryStatus) => enquiries.filter((item) => item.status === status).length;

  return (
    <section aria-labelledby="enquiries-heading">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 id="enquiries-heading" className="text-3xl">Enquiries</h1>
          <p className="mt-1 text-sm text-neutral-600">Quote requests and contact messages from the website.</p>
        </div>
        <button type="button" onClick={reload} className="btn-outline-navy self-start px-4 py-2 text-sm sm:self-auto">
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Refresh
        </button>
      </div>

      <div role="group" aria-label="Filter by status" className="mb-6 flex flex-wrap gap-2">
        <FilterChip active={filter === "all"} onClick={() => setFilter("all")} label={`All (${enquiries.length})`} />
        {ENQUIRY_STATUS_OPTIONS.map((option) => (
          <FilterChip
            key={option.value}
            active={filter === option.value}
            onClick={() => setFilter(option.value)}
            label={`${option.label} (${counts(option.value)})`}
          />
        ))}
      </div>

      {loading && <LoadingScreen />}

      {!loading && error && (
        <div role="alert" className="rounded-xl bg-error-50 p-6 text-center">
          <p className="font-medium text-error-700">{error}</p>
          <button type="button" onClick={reload} className="btn-navy mt-4">
            Try again
          </button>
        </div>
      )}

      {!loading && !error && visible.length === 0 && (
        <div className="rounded-xl bg-white p-10 text-center text-neutral-600 shadow-sm">
          No enquiries {filter === "all" ? "yet" : "with this status"}.
        </div>
      )}

      {!loading && !error && visible.length > 0 && (
        <div className="overflow-x-auto rounded-xl bg-white shadow-sm">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-neutral-200 bg-neutral-50 text-xs font-semibold uppercase tracking-wider text-neutral-500">
              <tr>
                <th scope="col" className="px-5 py-4">Received</th>
                <th scope="col" className="px-5 py-4">Name</th>
                <th scope="col" className="px-5 py-4">Type</th>
                <th scope="col" className="px-5 py-4">Service</th>
                <th scope="col" className="px-5 py-4">Status</th>
                <th scope="col" className="px-5 py-4"><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {visible.map((item) => {
                const status = ENQUIRY_STATUS_OPTIONS.find((option) => option.value === item.status);
                const service = SERVICE_OPTIONS.find((option) => option.value === item.service_slug);
                return (
                  <tr key={item.id} className="transition-colors hover:bg-neutral-50">
                    <td className="whitespace-nowrap px-5 py-4 text-neutral-600">{formatDateTime(item.created_at)}</td>
                    <td className="px-5 py-4 font-medium text-neutral-900">{item.full_name}</td>
                    <td className="px-5 py-4 text-neutral-700">{item.kind === "quote" ? "Quote" : "Contact"}</td>
                    <td className="px-5 py-4 text-neutral-700">{service?.label ?? "General"}</td>
                    <td className="px-5 py-4">
                      <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${status?.className ?? ""}`}>
                        {status?.label ?? item.status}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-right">
                      <button
                        type="button"
                        onClick={() => setSelected(item)}
                        className="rounded-md px-3 py-2 text-sm font-semibold text-primary-700 transition-colors hover:bg-primary-50"
                      >
                        View
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

        {selected && (
        <EnquiryDetail
          enquiry={selected}
          onClose={() => setSelected(null)}
          onChanged={reload}
        />
      )}
    </section>
  );
}

function FilterChip({ active, onClick, label }: { active: boolean; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`rounded-full border px-4 py-1.5 text-sm font-medium transition-colors ${
        active ? "border-primary-700 bg-primary-700 text-white" : "border-neutral-200 bg-white text-neutral-700 hover:border-primary-700"
      }`}
    >
      {label}
    </button>
  );
}
