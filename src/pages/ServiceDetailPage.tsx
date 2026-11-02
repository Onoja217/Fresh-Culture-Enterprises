import { Link, Navigate, useParams } from "react-router-dom";
import { ArrowRight, Check, CircleDot } from "lucide-react";
import Seo from "../components/Seo";
import PageHeader from "../components/PageHeader";
import Reveal from "../components/Reveal";
import CtaBanner from "../components/CtaBanner";
import ServiceCard from "../components/ServiceCard";
import { SERVICES, getService } from "../data/services";

export default function ServiceDetailPage() {
  const { slug } = useParams();
  const service = getService(slug);

  if (!service) return <Navigate to="/404" replace />;

  const Icon = service.icon;
  const related = SERVICES.filter((item) => item.slug !== service.slug).slice(0, 3);

  return (
    <>
      <Seo
        title={`${service.title} | Fresh Culture Enterprises`}
        description={service.metaDescription}
        path={`/services/${service.slug}`}
        image={service.image}
      />
      <PageHeader
        title={service.title}
        description={service.summary}
        crumbs={[{ label: "Our Services", to: "/services" }, { label: service.shortTitle }]}
        image={service.image}
        imageAlt={service.imageAlt}
      >
        <div className="flex flex-col gap-4 sm:flex-row">
          <Link to={`/quote?service=${service.slug}`} className="btn-gold px-7 py-3.5">
            Request This Service
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link to="/contact" className="btn-outline px-7 py-3.5">
            Ask a Question
          </Link>
        </div>
      </PageHeader>

      <section className="section bg-white">
        <div className="container-page grid gap-12 lg:grid-cols-[1.3fr_1fr] lg:gap-20">
          <Reveal>
            <div className="space-y-5 text-base leading-relaxed text-neutral-600 sm:text-lg">
              {service.intro.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
            </div>

            <h2 className="mt-14 text-3xl sm:text-4xl">What We Offer</h2>
            <ul className="mt-8 grid gap-4 sm:grid-cols-2">
              {service.services.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-3 rounded-lg border border-neutral-100 bg-neutral-50 px-5 py-4 text-sm font-medium text-neutral-800"
                >
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-secondary-600" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </Reveal>

          <Reveal delay={120}>
            <aside className="space-y-6 rounded-2xl bg-neutral-50 p-8">
              <span className="inline-flex h-12 w-12 items-center justify-center rounded-lg bg-primary-700 text-white">
                <Icon className="h-6 w-6" aria-hidden="true" />
              </span>
              <div>
                <h2 className="font-sans text-lg font-semibold text-primary-700">Ideal For</h2>
                <ul className="mt-3 space-y-3">
                  {service.idealFor.map((item) => (
                    <li key={item} className="flex gap-3 text-sm leading-relaxed text-neutral-600">
                      <CircleDot className="mt-1 h-3.5 w-3.5 shrink-0 text-accent-500" aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="border-t border-neutral-200 pt-6">
                <h2 className="font-sans text-lg font-semibold text-primary-700">How We Work</h2>
                <ul className="mt-3 space-y-3">
                  {service.approach.map((item) => (
                    <li key={item} className="flex gap-3 text-sm leading-relaxed text-neutral-600">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-secondary-600" aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <Link to={`/quote?service=${service.slug}`} className="btn-navy w-full">
                Request This Service
              </Link>
            </aside>
          </Reveal>
        </div>
      </section>

      <section className="section bg-neutral-50" aria-labelledby="related-heading">
        <div className="container-page">
          <h2 id="related-heading" className="mb-10 text-3xl sm:text-4xl">
            Other Services You May Need
          </h2>
          <div className="grid gap-8 md:grid-cols-2 xl:grid-cols-3">
            {related.map((item) => (
              <ServiceCard key={item.slug} service={item} />
            ))}
          </div>
        </div>
      </section>

      <CtaBanner
        title={`Ready to Discuss Your ${service.shortTitle} Needs?`}
        description="Send us your requirements and we will come back with next steps and a clear quotation."
      />
    </>
  );
}
