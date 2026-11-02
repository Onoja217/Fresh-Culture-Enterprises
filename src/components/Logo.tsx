import { Link } from "react-router-dom";

interface LogoProps {
  variant?: "light" | "dark";
}

export default function Logo({ variant = "dark" }: LogoProps) {
  const textClass = variant === "light" ? "text-white" : "text-primary-700";
  const subClass = variant === "light" ? "text-accent-300" : "text-secondary-600";

  return (
    <Link to="/" className="group flex items-center gap-3" aria-label="Fresh Culture Enterprises home">
      <svg viewBox="0 0 48 48" className="h-11 w-11 shrink-0 transition-transform duration-300 group-hover:rotate-3" aria-hidden="true">
        <rect width="48" height="48" rx="10" fill="#102B50" />
        <path d="M12 36V12h22v5.5H19v5.5h14v5.5H19V36z" fill="#E6A51A" />
        <path d="M36 36h-4V30h4z" fill="#07583B" />
      </svg>
      <span className="flex flex-col leading-tight">
        <span className={`font-display text-lg font-bold ${textClass}`}>Fresh Culture</span>
        <span className={`text-[0.65rem] font-semibold uppercase tracking-[0.22em] ${subClass}`}>Enterprises</span>
      </span>
    </Link>
  );
}
