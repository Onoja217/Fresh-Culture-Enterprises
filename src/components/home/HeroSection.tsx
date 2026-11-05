import { Link } from "react-router-dom";
import { ArrowRight, BadgeCheck, CalendarCheck, ShieldCheck } from "lucide-react";

const HERO_IMAGE =
  "https://images.pexels.com/photos/38706737/pexels-photo-38706737/free-photo-of-happy-construction-workers-on-scaffolding-in-abuja.jpeg?auto=compress&dpr=1&h=1600&w=2400";

const TRUST_ITEMS = [
  { label: "Professional Workmanship", icon: BadgeCheck },
  { label: "Reliable Service Delivery", icon: CalendarCheck },
  { label: "Quality and Safety Standards", icon: ShieldCheck },
];

export default function HeroSection() {
  return (
    <section className="relative isolate flex min-h-[calc(100svh-5rem)] items-center overflow-hidden bg-primary-900">
      <img
        src={HERO_IMAGE}
        alt="Nigerian construction workers wearing safety gear on a building site in Abuja"
        width={2000}
        height={1333}
        fetchPriority="high"
        className="absolute inset-0 -z-20 h-full w-full object-cover"
      />
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-primary-900/95 via-primary-900/80 to-primary-900/40" />

      <div className="container-page py-20 lg:py-28">
        <div className="max-w-3xl">
          <p className="animate-[fade-up_0.8s_ease-out_both] mb-6 inline-flex items-center gap-2 rounded-full border border-accent-400/50 bg-primary-900/50 px-4 py-1.5 text-sm font-medium text-accent-200">
            Construction | Procurement | Cleaning | Maintenance
          </p>
          <h1 className="animate-[fade-up_0.8s_ease-out_0.1s_both] text-4xl text-white sm:text-5xl lg:text-6xl">
            Building Better Spaces. <span className="text-accent-300">Delivering Reliable Solutions.</span>
          </h1>
          <p className="animate-[fade-up_0.8s_ease-out_0.2s_both] mt-6 max-w-2xl text-lg leading-relaxed text-primary-100">
            From construction and procurement to cleaning and property maintenance, Fresh Culture Enterprises delivers
            dependable solutions designed around your needs.
          </p>

          <div className="animate-[fade-up_0.8s_ease-out_0.3s_both] mt-10 flex flex-col gap-4 sm:flex-row">
            <Link to="/quote" className="btn-gold px-7 py-3.5">
              Request a Quote
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link to="/services" className="btn-outline px-7 py-3.5">
              Explore Our Services
            </Link>
          </div>

          <ul className="animate-[fade-up_0.8s_ease-out_0.4s_both] mt-12 grid gap-4 border-t border-white/20 pt-8 sm:grid-cols-3">
            {TRUST_ITEMS.map((item) => (
              <li key={item.label} className="flex items-center gap-3 text-sm font-medium text-white">
                <item.icon className="h-5 w-5 shrink-0 text-accent-300" aria-hidden="true" />
                <span>{item.label}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
