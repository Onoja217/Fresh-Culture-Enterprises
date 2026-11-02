import Seo from "../components/Seo";
import PageHeader from "../components/PageHeader";
import { COMPANY_NAME } from "../data/site";

type LegalKind = "privacy" | "terms";

const CONTENT: Record<LegalKind, { title: string; description: string; sections: { heading: string; body: string[] }[] }> = {
  privacy: {
    title: "Privacy Policy",
    description: "How Fresh Culture Enterprises collects, uses and protects personal information submitted through this website.",
    sections: [
      {
        heading: "What we collect",
        body: [
          "When you request a quote or send us a message, we collect the details you provide: your name, email address, phone number, the service you are interested in, the project location, your message, and any photo or document you attach.",
          "We do not use advertising trackers on this website.",
        ],
      },
      {
        heading: "How we use your information",
        body: [
          "We use your details only to respond to your enquiry, prepare a quotation, and manage the work you ask us to carry out. We will not sell your information or use it for unrelated marketing.",
        ],
      },
      {
        heading: "Where it is stored",
        body: [
          "Enquiries are stored securely in our database with access restricted to authorised staff. Attachments are kept in private storage and can only be opened by authorised staff.",
        ],
      },
      {
        heading: "Your rights",
        body: [
          "You can ask us what information we hold about you, ask us to correct it, or ask us to delete it. Use the contact details on our Contact Us page to make a request.",
        ],
      },
    ],
  },
  terms: {
    title: "Terms and Conditions",
    description: "The terms that apply when you use the Fresh Culture Enterprises website and submit enquiries.",
    sections: [
      {
        heading: "Website information",
        body: [
          "The information on this website describes our services in general terms. It does not form part of any contract. Service descriptions and examples may change without notice.",
        ],
      },
      {
        heading: "Quotations and contracts",
        body: [
          "A quotation is an estimate based on the information you provide. Work is only agreed once a quotation or work order has been accepted in writing by both parties. Prices and timings may change if the scope of work changes.",
        ],
      },
      {
        heading: "Enquiries and attachments",
        body: [
          "You confirm that the details and files you submit are accurate and that you have the right to share them. Do not upload material that is unlawful or that you do not have permission to share.",
        ],
      },
      {
        heading: "Limitation",
        body: [
          `${COMPANY_NAME} is not liable for losses arising from reliance on general website information. Nothing in these terms limits any rights you have under applicable law.`,
        ],
      },
    ],
  },
};

export default function LegalPage({ kind }: { kind: LegalKind }) {
  const content = CONTENT[kind];
  return (
    <>
      <Seo title={`${content.title} | ${COMPANY_NAME}`} description={content.description} path={`/${kind}`} />
      <PageHeader title={content.title} description={content.description} crumbs={[{ label: content.title }]} />
      <section className="section bg-white">
        <div className="container-page max-w-3xl space-y-10">
          {content.sections.map((section) => (
            <div key={section.heading}>
              <h2 className="text-2xl sm:text-3xl">{section.heading}</h2>
              <div className="mt-4 space-y-4 text-base leading-relaxed text-neutral-600">
                {section.body.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
              </div>
            </div>
          ))}
          <p className="text-sm text-neutral-500">Last updated: November 2026</p>
        </div>
      </section>
    </>
  );
}
