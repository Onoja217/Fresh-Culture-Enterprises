import { Link } from "react-router-dom";
import { MapPin, ArrowRight } from "lucide-react";
import type { Project } from "../types/database";
import { getCategoryLabel } from "../data/projectCategories";

export function formatCompletionDate(value: string | null): string | null {
  if (!value) return null;
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString("en-GB", { month: "long", year: "numeric" });
}

export default function ProjectCard({ project }: { project: Project }) {
  const completed = formatCompletionDate(project.completed_on);
  return (
    <Link to={`/projects/${project.slug}`} className="card group flex h-full flex-col overflow-hidden">
      <div className="relative aspect-[4/3] overflow-hidden bg-neutral-100">
        {project.cover_image_url && (
          <img
            src={project.cover_image_url}
            alt={project.title}
            width={1200}
            height={900}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
          />
        )}
        <span className="absolute left-4 top-4 rounded-full bg-white px-3 py-1 text-xs font-semibold uppercase tracking-wider text-primary-700 shadow-sm">
          {getCategoryLabel(project.category)}
        </span>
      </div>
      <div className="flex flex-1 flex-col p-6">
        <h3 className="text-xl">{project.title}</h3>
        <p className="mt-3 flex-1 text-sm leading-relaxed text-neutral-600">{project.summary}</p>
        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-neutral-500">
          {project.location && (
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
              {project.location}
            </span>
          )}
          {completed && <span>Completed {completed}</span>}
        </div>
        <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-primary-700 transition-colors group-hover:text-secondary-600">
          View project
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
        </span>
      </div>
    </Link>
  );
}
