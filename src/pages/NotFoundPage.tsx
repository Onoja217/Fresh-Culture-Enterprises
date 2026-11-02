import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import Seo from "../components/Seo";

export default function NotFoundPage() {
  return (
    <>
      <Seo title="Page Not Found | Fresh Culture Enterprises" description="The page you are looking for could not be found." path="/404" noIndex />
      <section className="flex min-h-[70vh] items-center bg-neutral-50 py-24">
        <div className="container-page text-center">
          <p className="font-display text-7xl font-bold text-secondary-600 sm:text-8xl">404</p>
          <h1 className="mt-6 text-3xl sm:text-4xl">We could not find that page</h1>
          <p className="mx-auto mt-4 max-w-md text-neutral-600">
            The page may have moved, or the link may be incorrect. Explore our services or request a quote instead.
          </p>
          <div className="mt-10 flex flex-col justify-center gap-4 sm:flex-row">
            <Link to="/" className="btn-navy">
              Back to Home
            </Link>
            <Link to="/services" className="btn-outline-navy">
              View Our Services
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
