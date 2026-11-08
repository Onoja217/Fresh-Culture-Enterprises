import { Link } from "react-router-dom";

interface LogoProps {
  variant?: "light" | "dark";
}

export default function Logo({ variant = "dark" }: LogoProps) {
  return (
    <Link to="/" className="group inline-flex items-center" aria-label="Fresh Culture Enterprises home">
      <img
        src="/WhatsApp%20Image%202026-11-08%20at%206.49.54%20AM.jpeg"
        alt="Fresh Culture Enterprises"
        width="220"
        height="64"
        loading="eager"
        decoding="async"
        className={`h-12 w-auto max-w-[220px] object-contain transition-transform duration-300 group-hover:scale-[1.02] ${variant === "light" ? "brightness-0 invert" : ""}`}
      />
    </Link>
  );
}
