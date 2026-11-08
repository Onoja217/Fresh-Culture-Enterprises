import { Link } from "react-router-dom";

interface LogoProps {
  variant?: "light" | "dark";
}

export default function Logo({ variant = "dark" }: LogoProps) {
  return (
    <Link
      to="/"
      data-variant={variant}
      className="group inline-flex items-center"
      aria-label="Fresh Culture Enterprises home"
    >
      <img
        src="/WhatsApp%20Image%202026-11-08%20at%206.49.54%20AM.jpeg"
        alt="Fresh Culture Enterprises"
        loading="eager"
        decoding="async"
        className="h-12 w-auto max-w-[220px] object-contain transition-transform duration-300 group-hover:scale-[1.02]"
      />
    </Link>
  );
}
