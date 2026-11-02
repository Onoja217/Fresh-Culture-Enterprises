import { WHY_CHOOSE_US } from "../../data/site";
import Reveal from "../Reveal";
import SectionHeading from "../SectionHeading";

export default function WhyUsSection() {
  return (
    <section className="section bg-white" aria-labelledby="why-heading">
      <div className="container-page">
        <Reveal>
          <SectionHeading eyebrow="Why Choose Us?" title="Quality Service. Reliable Results." />
        </Reveal>

        <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {WHY_CHOOSE_US.map((reason, index) => (
            <Reveal key={reason.title} delay={index * 60}>
              <div className="group h-full rounded-xl border border-neutral-100 bg-neutral-50 p-7 transition-all duration-300 hover:-translate-y-1 hover:border-secondary-200 hover:bg-white hover:shadow-md">
                <span className="inline-flex h-12 w-12 items-center justify-center rounded-lg bg-secondary-50 text-secondary-600 transition-colors duration-300 group-hover:bg-secondary-600 group-hover:text-white">
                  <reason.icon className="h-6 w-6" aria-hidden="true" />
                </span>
                <h3 className="mt-5 font-sans text-lg font-semibold leading-snug text-primary-700">{reason.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-neutral-600">{reason.text}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
