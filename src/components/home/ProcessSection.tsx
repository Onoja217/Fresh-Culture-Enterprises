import { PROCESS_STEPS } from "../../data/site";
import ProcessTimeline from "../ProcessTimeline";
import Reveal from "../Reveal";
import SectionHeading from "../SectionHeading";

export default function ProcessSection() {
  return (
    <section className="section bg-neutral-50" aria-labelledby="process-heading">
      <div className="container-page">
        <Reveal>
          <SectionHeading eyebrow="Our Work Process" title="From First Enquiry to Final Handover" description="A clear five-step process so you always know what happens next." />
        </Reveal>
        <div className="mt-16">
          <Reveal>
            <ProcessTimeline steps={PROCESS_STEPS} />
          </Reveal>
        </div>
      </div>
    </section>
  );
}
