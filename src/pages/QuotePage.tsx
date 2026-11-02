import Seo from "../components/Seo";
import PageHeader from "../components/PageHeader";
import EnquiryForm from "../components/forms/EnquiryForm";
import { isServiceSlug } from "../data/services";
import { useSearchParams } from "react-router-dom";

export default function QuotePage() {
  const [searchParams] = useSearchParams();
  const requested = searchParams.get("service") ?? "";
  const initialService = isServiceSlug(requested) ? requested : "";

  return (
    <>
      <Seo
        title="Request a Quote | Fresh Culture Enterprises"
        description="Request a quotation for construction, procurement, cleaning, facility maintenance or repair services. Tell us about your project and we will respond with next steps."
        path="/quote"
      />
      <PageHeader
        title="Request a Quote"
        description="Tell us about your project. The more detail you share, the more accurately we can plan and price the work."
        crumbs={[{ label: "Request a Quote" }]}
      />
      <section className="section bg-neutral-50">
        <div className="container-page max-w-3xl">
          <div className="rounded-2xl bg-white p-6 shadow-sm sm:p-10">
            <EnquiryForm key={initialService} kind="quote" initialService={initialService} />
          </div>
        </div>
      </section>
    </>
  );
}
