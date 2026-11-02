import { useAsyncData } from "../../hooks/useAsyncData";
import { listPublishedTestimonials } from "../../services/content";
import Reveal from "../Reveal";
import SectionHeading from "../SectionHeading";
import { Star } from "lucide-react";

export default function TestimonialsSection() {
  const { data: testimonials } = useAsyncData(listPublishedTestimonials, []);

  if (!testimonials || testimonials.length === 0) return null;

  return (
    <section className="section bg-white" aria-labelledby="testimonials-heading">
      <div className="container-page">
        <Reveal>
          <SectionHeading eyebrow="Testimonials" title="What Our Clients Say" />
        </Reveal>

        <div className="mt-14 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {testimonials.map((item, index) => (
            <Reveal key={item.id} delay={index * 70} className="h-full">
              <figure className="card flex h-full flex-col p-8">
                <div className="flex gap-1 text-accent-500" aria-label={`Rated ${item.rating} out of 5`}>
                  {Array.from({ length: 5 }, (_, starIndex) => (
                    <Star
                      key={starIndex}
                      className={`h-4 w-4 ${starIndex < item.rating ? "fill-current" : "text-neutral-200"}`}
                      aria-hidden="true"
                    />
                  ))}
                </div>
                <blockquote className="mt-5 flex-1 text-base leading-relaxed text-neutral-700">
                  &ldquo;{item.quote}&rdquo;
                </blockquote>
                <figcaption className="mt-6 border-t border-neutral-100 pt-5">
                  <p className="font-semibold text-primary-700">{item.author_name}</p>
                  {(item.author_role || item.company) && (
                    <p className="text-sm text-neutral-500">
                      {[item.author_role, item.company].filter(Boolean).join(", ")}
                    </p>
                  )}
                </figcaption>
              </figure>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
