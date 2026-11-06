import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import Reveal from "../Reveal";
import { MISSION_VALUES } from "../../data/site";

const COMPANY_IMAGE =
  "https://images.pexels.com/photos/18287137/pexels-photo-18287137/free-photo-of-women-working-on-laptops-in-an-office.jpeg?auto=compress&dpr=1&h=1200&w=1800";

export default function IntroSection() {
  return (
    <section className="section bg-white" aria-labelledby="intro-heading">
      <div className="container-page grid items-center gap-14 lg:grid-cols-2 lg:gap-20">
        <Reveal>
          <div className="relative">
            <img
              src={COMPANY_IMAGE}
              alt="Professional team collaborating in a Lagos office"
              width={1400}
              height={933}
              loading="lazy"
              decoding="async"
              className="aspect-[4/3] w-full rounded-2xl object-cover shadow-xl"
            />
            <div className="absolute -bottom-6 right-6 hidden rounded-xl bg-primary-700 px-6 py-5 text-white shadow-lg sm:block">
              <p className="font-display text-lg font-semibold">Five service divisions</p>
              <p className="text-sm text-primary-200">One accountable team</p>
            </div>
          </div>
        </Reveal>

        <Reveal delay={150}>
          <div>
            <p className="eyebrow mb-4">About Fresh Culture</p>
            <h2 id="intro-heading" className="text-3xl sm:text-4xl lg:text-5xl">
              Your Trusted Partner for Complete Property and Business Solutions.
            </h2>
            <p className="mt-6 text-base leading-relaxed text-neutral-600 sm:text-lg">
              Fresh Culture Enterprises is a multi-service company providing practical, dependable solutions for
              individuals, businesses, institutions, and property owners. We bring together construction, supply,
              cleaning and maintenance under one team, so you deal with one trusted partner instead of many.
            </p>
            <p className="mt-4 text-base leading-relaxed text-neutral-600">
              Our approach is simple: listen carefully, plan clearly, deliver to a high standard, and make sure you are
              satisfied before we hand over.
            </p>

            <dl className="mt-8 grid gap-6 sm:grid-cols-2">
              {MISSION_VALUES.slice(0, 2).map((item) => (
                <div key={item.title} className="border-l-2 border-accent-400 pl-4">
                  <dt className="font-sans text-sm font-semibold uppercase tracking-wider text-primary-700">{item.title}</dt>
                  <dd className="mt-2 text-sm leading-relaxed text-neutral-600">{item.text}</dd>
                </div>
              ))}
            </dl>

            <Link
              to="/about"
              className="mt-10 inline-flex items-center gap-2 text-sm font-semibold text-primary-700 transition-colors hover:text-secondary-600"
            >
              Read More About Us
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
