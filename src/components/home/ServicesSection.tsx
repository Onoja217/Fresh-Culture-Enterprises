import { SERVICES } from "../../data/services";
import Reveal from "../Reveal";
import SectionHeading from "../SectionHeading";
import ServiceCard from "../ServiceCard";

export default function ServicesSection() {
  return (
    <section id="services" className="section bg-neutral-50" aria-labelledby="services-heading">
      <div className="container-page">
        <Reveal>
          <SectionHeading
            eyebrow="Our Core Services"
            title="Five Divisions. One Standard of Service."
            description="Choose the service you need, or combine several. Every project is coordinated by the same accountable team."
          />
        </Reveal>

        <div className="mt-14 grid gap-8 md:grid-cols-2 xl:grid-cols-3">
          {SERVICES.map((service, index) => (
            <Reveal key={service.slug} delay={index * 80} className="h-full">
              <ServiceCard service={service} />
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
