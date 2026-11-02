import { Link, useParams } from "react-router-dom";
import { ArrowRight, MapPin, CalendarDays } from "lucide-react";
import Seo from "../components/Seo";
import PageHeader from "../components/PageHeader";
import CtaBanner from "../components/CtaBanner";
import LoadingScreen from "../components/LoadingScreen";
import { useAsyncData } from "../hooks/useAsyncData";
import { getPublishedProject } from "../services/portfolio";
import { getCategoryLabel, PROJECT_CATEGORY_CARDS } from "../data/projectCategories";
import type { ProjectCategory } from "../types/database";
import { formatCompletionDate } from "../components/ProjectCard";

function serviceSlugForCategory(category: ProjectCategory): string {
  return PROJECT_CATEGORY_CARDS.find((card) => card.value === category)?.serviceSlug ?? "construction-renovation";
}

export default function ProjectDetailPage() {
  const { slug = "" } = useParams();
  const { data: project, loading, error, reload } = useAsyncData(() => getPublishedProject(slug), [slug]);

  if (loading) return <LoadingScreen />;

  if (error) {
    return (
      <section className="section">
        <div className="container-page text-center" role="alert">
          <p className="font-semibold text-error-700">{error}</p>
          <button type="button" onClick={reload} className="btn-navy mt-6">
            Try again
          </button>
        </div>
      </section>
    );
  }

  if (!project) {
    return (
      <section className="section">
        <div className="container-page text-center">
          <h1 className="text-4xl">Project not found</h1>
          <p className="mt-4 text-neutral-600">This project may have been removed or is not yet published.</p>
          <Link to="/projects" className="btn-navy mt-8">
            Back to Projects
          </Link>
        </div>
      </section>
    );
  }

  const completed = formatCompletionDate(project.completed_on);
  const images = [project.cover_image_url, ...project.gallery_image_urls].filter((url): url is string => Boolean(url));

  return (
    <>
      <Seo
        title={`${project.title} | Our Projects | Fresh Culture Enterprises`}
        description={project.summary}
        path={`/projects/${project.slug}`}
        image={project.cover_image_url ?? undefined}
      />
      <PageHeader
        title={project.title}
        description={project.summary}
        crumbs={[{ label: "Projects", to: "/projects" }, { label: project.title }]}
      >
        <div className="flex flex-wrap gap-x-6 gap-y-3 text-sm text-primary-100">
          <span className="inline-flex items-center gap-2">
            <span className="rounded-full bg-accent-400 px-3 py-1 font-semibold text-primary-900">
              {getCategoryLabel(project.category)}
            </span>
          </span>
          {project.location && (
            <span className="inline-flex items-center gap-2">
              <MapPin className="h-4 w-4" aria-hidden="true" />
              {project.location}
            </span>
          )}
          {completed && (
            <span className="inline-flex items-center gap-2">
              <CalendarDays className="h-4 w-4" aria-hidden="true" />
              Completed {completed}
            </span>
          )}
        </div>
      </PageHeader>

      <section className="section bg-white">
        <div className="container-page grid gap-12 lg:grid-cols-[1.4fr_1fr] lg:gap-16">
          <div className="space-y-5 whitespace-pre-line text-base leading-relaxed text-neutral-600 sm:text-lg">
            {project.description}
          </div>
          <aside className="rounded-2xl bg-neutral-50 p-8">
            <h2 className="text-2xl">Planning something similar?</h2>
            <p className="mt-3 text-sm leading-relaxed text-neutral-600">
              Tell us about your property and requirements and we will outline a suitable approach.
            </p>
            <Link to={`/quote?service=${serviceSlugForCategory(project.category)}`} className="btn-gold mt-6 w-full">
              Request a Quote
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </aside>
        </div>

        {images.length > 0 && (
          <div className="container-page mt-16 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {images.map((url, index) => (
              <img
                key={url}
                src={url}
                alt={`${project.title} photograph ${index + 1}`}
                width={1200}
                height={900}
                loading="lazy"
                decoding="async"
                className="aspect-[4/3] w-full rounded-xl object-cover"
              />
            ))}
          </div>
        )}
      </section>

      <CtaBanner
        title="Start Your Own Project With Us"
        description="Whether you need construction, procurement, cleaning, or property maintenance, our team is ready to discuss your requirements."
      />
    </>
  );
}

