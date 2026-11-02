import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { SERVICES } from "../../data/services";
import Reveal from "../Reveal";
import SectionHeading from "../SectionHeading";
import { PROJECT_CATEGORY_CARDS } from "../../data/projectCategories";

export default function WorkSection() {
  return (
    <section className="section bg-primary-700 text-white" aria-labelledby="work-heading">
      <div className="container-page">
        <Reveal>
          <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
            <SectionHeading
              tone="dark"
              align="left"
              eyebrow="Our Work"
              title="Projects Across Every Division"
              description="Browse construction, renovation, cleaning, maintenance and supply work from our portfolio."
            />
            <Link to="/projects" className="btn-outline shrink-0 self-start md:self-auto">
              View All Projects
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </Reveal>

        <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
          {PROJECT_CATEGORY_CARDS.map((category, index) => {
            const image = SERVICES.find((service) => service.slug === category.serviceSlug)?.image ?? "";
            return (
              <Reveal key={category.value} delay={index * 70} className="h-full">
                <Link
                  to={`/projects?category=${category.value}`}
                  className="group relative block h-full overflow-hidden rounded-xl bg-primary-800 aspect-[4/5] sm:aspect-[3/4] lg:aspect-[3/4]"
                >
                  <img
                    src={image}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="absolute inset-0 h-full w-full object-cover opacity-70 transition-all duration-700 group-hover:scale-105 group-hover:opacity-90"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-primary-900 via-primary-900/50 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-5">
                    <p className="font-sans text-xs font-semibold uppercase tracking-[0.16em] text-accent-300">{category.label}</p>
                    <p className="mt-2 font-sans text-base font-semibold leading-snug text-white">{category.description}</p>
                  </div>
                </Link>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
