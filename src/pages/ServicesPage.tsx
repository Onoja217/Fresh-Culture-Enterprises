import Seo from "../components/Seo";
import PageHeader from "../components/PageHeader";
import ServiceCard from "../components/ServiceCard";
import CtaBanner from "../components/CtaBanner";
import Reveal from "../components/Reveal";
import { SERVICES } from "../data/services";

export default function ServicesPage() {
  return (
    <>
      <Seo
        title="Our Services | Construction, Procurement, Cleaning and Maintenance"
        description="Explore Fresh Culture Enterprises services: construction and renovation, procurement and supplies, cleaning, facility and property maintenance, and repairs."
        path="/services"
      />
      <PageHeader
        title="Our Services"
        description="Five service divisions, one accountable team. Choose a single service or combine several for a complete solution."
        crumbs={[{ label: "Our Services" }]}
      />
      <section className="section bg-neutral-50">
        <div className="container-page grid gap-8 md:grid-cols-2 xl:grid-cols-3">
          {SERVICES.map((service, index) => (
            <Reveal key={service.slug} delay={index * 80} className="h-full">
              <ServiceCard service={service} />
            </Reveal>
          ))}
        </div>
      </section>
      <CtaBanner
        title="Not Sure Which Service You Need?"
        description="Describe your situation and we will recommend the right combination of services for your property or business."
      />
    </>
  );
}
