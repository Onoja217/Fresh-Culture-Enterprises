import Seo from "../components/Seo";
import PageHeader from "../components/PageHeader";
import Reveal from "../components/Reveal";
import SectionHeading from "../components/SectionHeading";
import CtaBanner from "../components/CtaBanner";
import WhyUsSection from "../components/home/WhyUsSection";
import { MISSION_VALUES } from "../data/site";

const ABOUT_IMAGE =
  "https://images.pexels.com/photos/18287137/pexels-photo-18287137/free-photo-of-women-working-on-laptops-in-an-office.jpeg?auto=compress&dpr=1&h=1200&w=1800";

export default function AboutPage() {
  return (
    <>
      <Seo
        title="About Us | Fresh Culture Enterprises"
        description="Learn about Fresh Culture Enterprises, a multi-service company delivering construction, procurement, cleaning, maintenance and repair solutions with a customer-focused approach."
        path="/about"
      />
      <PageHeader
        title="A Multi-Service Partner You Can Rely On"
        description="Fresh Culture Enterprises brings construction, supply, cleaning and maintenance together so individuals, businesses, institutions and property owners get dependable results from one team."
        crumbs={[{ label: "About Us" }]}
        image={ABOUT_IMAGE}
        imageAlt="Professional team collaborating in a Lagos office"
      />

      <section className="section bg-white">
        <div className="container-page grid gap-12 lg:grid-cols-2 lg:gap-20">
          <Reveal>
            <SectionHeading
              align="left"
              eyebrow="Who We Are"
              title="Practical Solutions, Delivered with Care"
            />
          </Reveal>
          <Reveal delay={120} className="space-y-5 text-base leading-relaxed text-neutral-600 sm:text-lg">
            <p>
              We started with a simple idea: property owners and businesses should be able to get construction, supplies,
              cleaning and maintenance from a team that communicates clearly and does what it says.
            </p>
            <p>
              Today we serve homeowners, commercial clients, institutions and property managers. Each project is scoped
              carefully, planned with realistic timings, and checked before handover, so the result looks right and lasts.
            </p>
          </Reveal>
        </div>
      </section>

      <section className="section bg-neutral-50" aria-labelledby="values-heading">
        <div className="container-page">
          <Reveal>
            <SectionHeading eyebrow="Mission and Values" title="What Guides Our Work" />
          </Reveal>
          <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {MISSION_VALUES.map((item, index) => (
              <Reveal key={item.title} delay={index * 70} className="h-full">
                <div className="card h-full p-7">
                  <span className="mb-4 block h-1 w-12 rounded-full bg-accent-400" aria-hidden="true" />
                  <h3 className="font-sans text-xl font-semibold">{item.title}</h3>
                  <p className="mt-3 text-sm leading-relaxed text-neutral-600">{item.text}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      <WhyUsSection />
      <CtaBanner
        title="Tell Us About Your Property or Business"
        description="Share your requirements and we will explain how we can help, and what the next steps look like."
      />
    </>
  );
}
