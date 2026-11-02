import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import ProjectForm from "./ProjectForm";
import LoadingScreen from "../LoadingScreen";
import { useAsyncData } from "../../hooks/useAsyncData";
import { deleteProject, listAllProjects } from "../../services/portfolio";
import { getCategoryLabel } from "../../data/projectCategories";
import type { Project } from "../../types/database";

type Editing = { mode: "create" } | { mode: "edit"; project: Project } | null;

export default function ProjectsPanel() {
  const { data, loading, error, reload } = useAsyncData(listAllProjects, []);
  const [editing, setEditing] = useState<Editing>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const projects = data ?? [];

  const remove = async (project: Project) => {
    if (!window.confirm(`Delete "${project.title}"? It will be removed from the website.`)) return;
    setActionError(null);
    try {
      await deleteProject(project.id);
      reload();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "The project could not be deleted.");
    }
  };

  return (
    <section aria-labelledby="projects-admin-heading">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 id="projects-admin-heading" className="text-3xl">Projects</h1>
          <p className="mt-1 text-sm text-neutral-600">Manage the portfolio shown on the Projects page. Only published projects are visible.</p>
        </div>
        <button type="button" onClick={() => setEditing({ mode: "create" })} className="btn-navy self-start sm:self-auto">
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add project
        </button>
      </div>

      {actionError && (
        <div role="alert" className="mb-6 rounded-md bg-error-50 px-4 py-3 text-sm font-medium text-error-700">
          {actionError}
        </div>
      )}

      {loading && <LoadingScreen />}

      {!loading && error && (
        <div role="alert" className="rounded-xl bg-error-50 p-6 text-center">
          <p className="font-medium text-error-700">{error}</p>
          <button type="button" onClick={reload} className="btn-navy mt-4">
            Try again
          </button>
        </div>
      )}

      {!loading && !error && projects.length === 0 && (
        <div className="rounded-xl bg-white p-10 text-center text-neutral-600 shadow-sm">
          No projects yet. Add your first completed project to start the portfolio.
        </div>
      )}

      {!loading && !error && projects.length > 0 && (
        <ul className="divide-y divide-neutral-100 overflow-hidden rounded-xl bg-white shadow-sm">
          {projects.map((project) => (
            <li key={project.id} className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
              <div className="h-16 w-24 shrink-0 overflow-hidden rounded-lg bg-neutral-100">
                {project.cover_image_url && (
                  <img src={project.cover_image_url} alt="" className="h-full w-full object-cover" loading="lazy" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold text-neutral-900">{project.title}</p>
                <p className="mt-1 text-sm text-neutral-600">
                  {getCategoryLabel(project.category)} | {project.gallery_image_urls.length + (project.cover_image_url ? 1 : 0)} photo(s)
                </p>
              </div>
              <span
                className={`inline-flex w-fit rounded-full px-2.5 py-1 text-xs font-semibold ${
                  project.is_published ? "bg-secondary-50 text-secondary-700" : "bg-neutral-100 text-neutral-600"
                }`}
              >
                {project.is_published ? "Published" : "Draft"}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setEditing({ mode: "edit", project })}
                  className="inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm font-semibold text-primary-700 hover:bg-primary-50"
                >
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => remove(project)}
                  className="inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm font-semibold text-error-700 hover:bg-error-50"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {editing && (
        <ProjectForm
          project={editing.mode === "edit" ? editing.project : null}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            reload();
          }}
        />
      )}
    </section>
  );
}
