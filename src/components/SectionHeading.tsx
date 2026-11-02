import type { ReactNode } from "react";

interface SectionHeadingProps {
  eyebrow?: string;
  title: string;
  description?: ReactNode;
  align?: "left" | "center";
  tone?: "light" | "dark";
}

export default function SectionHeading({ eyebrow, title, description, align = "center", tone = "light" }: SectionHeadingProps) {
  const alignClass = align === "center" ? "mx-auto text-center" : "text-left";
  const titleClass = tone === "dark" ? "text-white" : "text-primary-700";
  const textClass = tone === "dark" ? "text-primary-100" : "text-neutral-600";
  const eyebrowClass = tone === "dark" ? "text-accent-300" : "text-secondary-600";

  return (
    <div className={`max-w-3xl ${alignClass}`}>
      {eyebrow && <p className={`mb-4 text-sm font-semibold uppercase tracking-[0.18em] ${eyebrowClass}`}>{eyebrow}</p>}
      <h2 className={`text-3xl sm:text-4xl lg:text-5xl ${titleClass}`}>{title}</h2>
      {description && <div className={`mt-5 text-base leading-relaxed sm:text-lg ${textClass}`}>{description}</div>}
    </div>
  );
}
