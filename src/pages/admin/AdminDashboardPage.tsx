import { useState } from "react";
import { Inbox, FolderKanban, Quote as QuoteIcon, Settings, LogOut } from "lucide-react";
import Logo from "../../components/Logo";
import Seo from "../../components/Seo";
import EnquiriesPanel from "../../components/admin/EnquiriesPanel";
import ProjectsPanel from "../../components/admin/ProjectsPanel";
import TestimonialsPanel from "../../components/admin/TestimonialsPanel";
import SettingsPanel from "../../components/admin/SettingsPanel";
import { signOutStaff } from "../../services/auth";

type TabKey = "enquiries" | "projects" | "testimonials" | "settings";

const TABS: { key: TabKey; label: string; icon: typeof Inbox }[] = [
  { key: "enquiries", label: "Enquiries", icon: Inbox },
  { key: "projects", label: "Projects", icon: FolderKanban },
  { key: "testimonials", label: "Testimonials", icon: QuoteIcon },
  { key: "settings", label: "Company details", icon: Settings },
];

export default function AdminDashboardPage() {
  const [tab, setTab] = useState<TabKey>("enquiries");

  return (
    <div className="min-h-screen bg-neutral-50">
      <Seo title="Staff Dashboard | Fresh Culture Enterprises" description="Staff dashboard." path="/admin" noIndex />
      <header className="sticky top-0 z-30 border-b border-neutral-200 bg-white">
        <div className="container-page flex h-16 items-center justify-between gap-4">
          <Logo />
          <button
            type="button"
            onClick={() => signOutStaff()}
            className="inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-neutral-700 transition-colors hover:bg-neutral-100"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Sign out
          </button>
        </div>
      </header>

      <div className="container-page py-8 lg:py-12">
        <nav aria-label="Dashboard sections" className="mb-8 flex gap-2 overflow-x-auto border-b border-neutral-200">
          {TABS.map((item) => {
            const Icon = item.icon;
            const active = tab === item.key;
            return (
              <button
                key={item.key}
                type="button"
                aria-current={active ? "page" : undefined}
                onClick={() => setTab(item.key)}
                className={`-mb-px inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold transition-colors ${
                  active ? "border-accent-400 text-primary-700" : "border-transparent text-neutral-500 hover:text-primary-700"
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {item.label}
              </button>
            );
          })}
        </nav>

        {tab === "enquiries" && <EnquiriesPanel />}
        {tab === "projects" && <ProjectsPanel />}
        {tab === "testimonials" && <TestimonialsPanel />}
        {tab === "settings" && <SettingsPanel />}
      </div>
    </div>
  );
}
