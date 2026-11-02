import Seo from "../components/Seo";
import PageHeader from "../components/PageHeader";
import EnquiryForm from "../components/forms/EnquiryForm";
import ContactDetails from "../components/contact/ContactDetails";
import Reveal from "../components/Reveal";

export default function ContactPage() {
  return (
    <>
      <Seo
        title="Contact Us | Fresh Culture Enterprises"
        description="Contact Fresh Culture Enterprises by phone, email, WhatsApp or our contact form to discuss construction, procurement, cleaning, maintenance and repair services."
        path="/contact"
      />
      <PageHeader
        title="Contact Us"
        description="Have a question or want to talk through your requirements? Send us a message and our team will respond."
        crumbs={[{ label: "Contact Us" }]}
      />
      <section className="section bg-white">
        <div className="container-page grid gap-12 lg:grid-cols-[1fr_1.2fr] lg:gap-16">
          <Reveal>
            <h2 className="mb-8 text-3xl sm:text-4xl">Get in Touch</h2>
            <ContactDetails />
          </Reveal>
          <Reveal delay={120}>
            <div className="rounded-2xl bg-neutral-50 p-6 sm:p-10">
              <h2 className="mb-8 text-2xl sm:text-3xl">Send Us a Message</h2>
              <EnquiryForm kind="contact" />
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}
