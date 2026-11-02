import { Link } from "react-router-dom";
import { ArrowRight, Check } from "lucide-react";
import type { ServiceDefinition } from "../data/services";

interface ServiceCardProps {
  service: ServiceDefinition;
}

export default function ServiceCard({ service }: ServiceCardProps) {
  const Icon = service.icon;
  return (
    <article className="card group flex h-full flex-col overflow-hidden">
      <div className="relative aspect-[16/10] overflow-hidden">
        <img
          src={service.image}
          alt={service.imageAlt}
          width={940}
          height={650}
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
        />
        <span className="absolute left-4 top-4 inline-flex h-11 w-11 items-center justify-center rounded-lg bg-white text-primary-700 shadow-md">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
      </div>

      <div className="flex flex-1 flex-col p-6 sm:p-7">
        <h3 className="text-2xl">{service.title}</h3>
        <p className="mt-3 text-sm leading-relaxed text-neutral-600">{service.summary}</p>

        <ul className="mt-5 space-y-2.5">
          {service.services.slice(0, 4).map((item) => (
            <li key={item} className="flex items-start gap-2.5 text-sm text-neutral-700">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-secondary-600" aria-hidden="true" />
              <span>{item}</span>
            </li>
          ))}
        </ul>

        <div className="mt-auto flex flex-col gap-3 pt-7 sm:flex-row sm:items-center sm:justify-between">
          <Link
            to={`/services/${service.slug}`}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary-700 transition-colors hover:text-secondary-600"
          >
            Learn More
            <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1" aria-hidden="true" />
          </Link>
          <Link
            to={`/quote?service=${service.slug}`}
            className="btn-outline-navy px-4 py-2 text-xs sm:text-sm"
          >
            Request This Service
          </Link>
        </div>
      </div>
    </article>
  );
}
