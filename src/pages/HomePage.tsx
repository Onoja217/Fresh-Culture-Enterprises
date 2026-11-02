import Seo from "../components/Seo";
import HeroSection from "../components/home/HeroSection";
import IntroSection from "../components/home/IntroSection";
import ServicesSection from "../components/home/ServicesSection";
import WhyUsSection from "../components/home/WhyUsSection";
import WorkSection from "../components/home/WorkSection";
import ProcessSection from "../components/home/ProcessSection";
import TestimonialsSection from "../components/home/TestimonialsSection";
import FaqAccordion from "../components/FaqAccordion";
import CtaBanner from "../components/CtaBanner";
import Reveal from "../components/Reveal";
import SectionHeading from "../components/SectionHeading";
import { COMPANY_NAME, FAQS } from "../data/site";

const structuredData = {
  "@context": "https://schema.org",
  "@type": "Organization",
  name: COMPANY_NAME,
  description:
    "Multi-service company providing construction and renovation, procurement and supplies, cleaning, facility maintenance and repairs.",
  makesOffer: [
    "Construction and renovation",
    "Procurement and supplies",
    "Cleaning services",
    "Facility and property maintenance",
    "Repairs and general maintenance",
  ].map((name) => ({ "@type": "Offer", itemOffered: { "@type": "Service", name } })),
};

export default function HomePage() {
  return (
    <>
      <Seo
        title="Construction, Procurement, Cleaning and Property Maintenance | Fresh Culture Enterprises"
        description="Fresh Culture Enterprises delivers construction and renovation, procurement and supplies, cleaning, facility maintenance and repair services. Request a quote today."
        path="/"
        structuredData={structuredData}
      />
      <HeroSection />
      <IntroSection />
      <ServicesSection />
      <WhyUsSection />
      <WorkSection />
      <ProcessSection />
      <TestimonialsSection />
      <section className="section bg-neutral-50" aria-labelledby="faq-heading">
        <div className="container-page grid gap-12 lg:grid-cols-[1fr_1.4fr] lg:gap-16">
          <Reveal>
            <SectionHeading
              align="left"
              eyebrow="FAQs"
              title="Frequently Asked Questions"
              description="Quick answers about our services, quotations and how to get started."
            />
          </Reveal>
          <Reveal delay={120}>
            <FaqAccordion items={FAQS} />
          </Reveal>
        </div>
      </section>
      <CtaBanner
        title="Let's Get Your Next Project Started."
        description="Whether you need construction, procurement, cleaning, or property maintenance, our team is ready to discuss your requirements."
      />
    </>
  );
}
