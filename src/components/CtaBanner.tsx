import { Link } from "react-router-dom";
import { ArrowRight, Mail } from "lucide-react";

interface CtaBannerProps {
  title: string;
  description: string;
}

export default function CtaBanner({ title, description }: CtaBannerProps) {
  return (
    <section className="bg-secondary-600 py-16 text-white sm:py-20" aria-labelledby="cta-heading">
      <div className="container-page flex flex-col items-start gap-8 lg:flex-row lg:items-center lg:justify-between">
        <div className="max-w-2xl">
          <h2 id="cta-heading" className="text-3xl text-white sm:text-4xl">
            {title}
          </h2>
          <p className="mt-4 text-base leading-relaxed text-secondary-50">{description}</p>
        </div>
        <div className="flex w-full flex-col gap-4 sm:w-auto sm:flex-row">
          <Link to="/quote" className="btn-gold px-7 py-3.5">
            Request a Quote
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link to="/contact" className="btn-outline px-7 py-3.5">
            <Mail className="h-4 w-4" aria-hidden="true" />
            Contact Our Team
          </Link>
        </div>
      </div>
    </section>
  );
}
