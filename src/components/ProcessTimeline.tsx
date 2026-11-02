import type { ReactNode } from "react";
import type { ReasonItem } from "../data/site";

export default function ProcessTimeline({ steps }: { steps: ReasonItem[] }) {
  return (
    <ol className="relative grid gap-10 lg:grid-cols-5 lg:gap-6">
      <span
        className="absolute bottom-6 left-6 top-6 w-px bg-secondary-200 lg:bottom-auto lg:left-0 lg:right-0 lg:top-6 lg:h-px lg:w-auto"
        aria-hidden="true"
      />
      {steps.map((step, index) => (
        <TimelineStep key={step.title} index={index} title={step.title} text={step.text} icon={<step.icon className="h-5 w-5" aria-hidden="true" />} />
      ))}
    </ol>
  );
}

function TimelineStep({ index, title, text, icon }: { index: number; title: string; text: string; icon: ReactNode }) {
  return (
    <li className="relative flex gap-6 pl-0 lg:flex-col lg:gap-5 lg:pl-0">
      <span className="relative z-10 flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-secondary-600 bg-white font-display text-lg font-bold text-secondary-600 shadow-sm transition-colors duration-300 hover:bg-secondary-600 hover:text-white">
        {index + 1}
      </span>
      <div className="pt-1 lg:pt-0">
        <div className="mb-2 flex items-center gap-2 text-primary-700">
          {icon}
          <h3 className="font-sans text-lg font-semibold leading-snug">{title}</h3>
        </div>
        <p className="text-sm leading-relaxed text-neutral-600">{text}</p>
      </div>
    </li>
  );
}
