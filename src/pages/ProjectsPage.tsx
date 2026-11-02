import { Link, useSearchParams } from "react-router-dom";
import Seo from "../components/Seo";
import PageHeader from "../components/PageHeader";
import ProjectCard from "../components/ProjectCard";
import CtaBanner from "../components/CtaBanner";
import LoadingScreen from "../components/LoadingScreen";
import { useAsyncData } from "../hooks/useAsyncData";
import { listPublishedProjects } from "../services/portfolio";
import { PROJECT_CATEGORY_CARDS, isProjectCategory } from "../data/projectCategories";
import type { ProjectCategory } from "../types/database";

const FILTERS: { value: ProjectCategory | null; label: string }[] = [
  { value: null, label: "All Projects" },
  ...PROJECT_CATEGORY_CARDS.map((card) => ({ value: card.value, label: card.label })),
];

export default function ProjectsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get("category");
  const active: ProjectCategory | null = isProjectCategory(requested) ? requested : null;
  const { data: projects, loading, error, reload } = useAsyncData(listPublishedProjects, []);

  const visible = (projects ?? []).filter((project) => !active || project.category === active);

  return (
    <>
      <Seo
        title="Our Projects | Construction, Renovation, Cleaning and Maintenance Portfolio"
        description="Browse Fresh Culture Enterprises projects across construction, renovation, cleaning, facility maintenance and procurement."
        path="/projects"
      />
      <PageHeader
        title="Our Projects"
        description="A selection of construction, renovation, cleaning, maintenance and supply work carried out by our team."
        crumbs={[{ label: "Projects" }]}
      />

      <section className="section bg-white">
        <div className="container-page">
          <div role="group" aria-label="Filter projects by category" className="mb-12 flex flex-wrap gap-3">
            {FILTERS.map((filter) => {
              const isActive = filter.value === active;
              return (
                <button
                  key={filter.label}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => {
                    const next = new URLSearchParams(searchParams);
                    if (filter.value) next.set("category", filter.value);
                    else next.delete("category");
                    setSearchParams(next);
                  }}
                  className={`rounded-full border px-5 py-2 text-sm font-medium transition-all duration-200 ${
                    isActive
                      ? "border-primary-700 bg-primary-700 text-white"
                      : "border-neutral-200 text-neutral-700 hover:border-primary-700 hover:text-primary-700"
                  }`}
                >
                  {filter.label}
                </button>
              );
            })}
          </div>

          {loading && <LoadingScreen />}

          {!loading && error && (
            <div className="rounded-xl border border-error-500/30 bg-error-50 p-8 text-center" role="alert">
              <p className="font-semibold text-error-700">{error}</p>
              <button type="button" onClick={reload} className="btn-navy mt-5">
                Try again
              </button>
            </div>
          )}

          {!loading && !error && visible.length > 0 && (
            <div className="grid gap-8 md:grid-cols-2 xl:grid-cols-3">
              {visible.map((project) => (
                <ProjectCard key={project.id} project={project} />
              ))}
            </div>
          )}

          {!loading && !error && visible.length === 0 && (
            <div className="rounded-2xl bg-neutral-50 p-10 text-center sm:p-16">
              <h2 className="text-2xl sm:text-3xl">Our portfolio is being updated</h2>
              <p className="mx-auto mt-4 max-w-xl text-neutral-600">
                {active
                  ? "We have no published projects in this category yet."
                  : "Our project gallery will appear here as we publish completed work."}{" "}
                If you would like to see examples of similar work, please get in touch.
              </p>
              <div className="mt-8 flex flex-col justify-center gap-4 sm:flex-row">
                <Link to="/contact" className="btn-navy">
                  Contact Our Team
                </Link>
                {active && (
                  <Link to="/projects" className="btn-outline-navy">
                    View All Projects
                  </Link>
                )}
              </div>
            </div>
          )}
        </div>
      </section>

      <CtaBanner
        title="Planning a Project of Your Own?"
        description="Tell us what you have in mind and we will help you plan the scope, timing and budget."
      />
    </>
  );
}
