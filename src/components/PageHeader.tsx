import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";

export interface Crumb {
  label: string;
  to?: string;
}

interface PageHeaderProps {
  title: string;
  description?: string;
  crumbs: Crumb[];
  image?: string;
  imageAlt?: string;
  children?: ReactNode;
}

export default function PageHeader({ title, description, crumbs, image, imageAlt = "", children }: PageHeaderProps) {
  return (
    <section className="relative isolate overflow-hidden bg-primary-700 text-white">
      {image && (
        <>
          <img
            src={image}
            alt={imageAlt}
            width={1600}
            height={900}
            fetchPriority="high"
            className="absolute inset-0 -z-20 h-full w-full object-cover"
          />
          <div className="absolute inset-0 -z-10 bg-primary-900/85" />
        </>
      )}
      <div className="container-page py-16 sm:py-20 lg:py-24">
        <nav aria-label="Breadcrumb" className="mb-6">
          <ol className="flex flex-wrap items-center gap-1.5 text-sm text-primary-200">
            <li>
              <Link to="/" className="transition-colors hover:text-accent-300">
                Home
              </Link>
            </li>
            {crumbs.map((crumb) => (
              <li key={crumb.label} className="flex items-center gap-1.5">
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                {crumb.to ? (
                  <Link to={crumb.to} className="transition-colors hover:text-accent-300">
                    {crumb.label}
                  </Link>
                ) : (
                  <span aria-current="page" className="text-white">
                    {crumb.label}
                  </span>
                )}
              </li>
            ))}
          </ol>
        </nav>
        <h1 className="max-w-4xl text-4xl text-white sm:text-5xl lg:text-6xl">{title}</h1>
        {description && <p className="mt-6 max-w-3xl text-lg leading-relaxed text-primary-100">{description}</p>}
        {children && <div className="mt-8">{children}</div>}
      </div>
    </section>
  );
}
