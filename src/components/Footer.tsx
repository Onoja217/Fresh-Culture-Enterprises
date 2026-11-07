import { Link } from "react-router-dom";
import { Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import Logo from "./Logo";
import { NAV_LINKS } from "../data/site";
import { SERVICES } from "../data/services";
import { useSiteSettings } from "../hooks/useSiteSettings";
import { DEFAULT_CONTACT_DETAILS, whatsappLink, telLink, mailLink } from "../lib/contact";

export default function Footer() {
  const { settings } = useSiteSettings();
  const year = new Date().getFullYear();
  const phone = settings.phone || DEFAULT_CONTACT_DETAILS.phone;
  const email = settings.email || DEFAULT_CONTACT_DETAILS.email;
  const whatsapp = settings.whatsapp || DEFAULT_CONTACT_DETAILS.whatsapp;
  const socials = [
    { label: "Facebook", url: settings.facebook },
    { label: "Instagram", url: settings.instagram },
    { label: "LinkedIn", url: settings.linkedin },
  ].filter((item): item is { label: string; url: string } => Boolean(item.url));

  return (
    <footer className="bg-primary-700 text-primary-100">
      <div className="container-page grid gap-12 py-16 md:grid-cols-2 lg:grid-cols-4">
        <div className="space-y-5">
          <Logo variant="light" />
          <p className="max-w-xs text-sm leading-relaxed text-primary-200">
            Construction, procurement, cleaning and property maintenance for homes, businesses and institutions.
          </p>
          {socials.length > 0 && (
            <ul className="flex gap-3">
              {socials.map((social) => (
                <li key={social.label}>
                  <a
                    href={social.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-md border border-primary-500 px-3 py-1.5 text-sm transition-colors hover:border-accent-400 hover:text-accent-300"
                  >
                    {social.label}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <h2 className="mb-5 font-sans text-sm font-semibold uppercase tracking-[0.16em] text-white">Quick Links</h2>
          <ul className="space-y-3 text-sm">
            {NAV_LINKS.map((link) => (
              <li key={link.to}>
                <Link to={link.to} className="transition-colors hover:text-accent-300">
                  {link.label}
                </Link>
              </li>
            ))}
            <li>
              <Link to="/quote" className="transition-colors hover:text-accent-300">
                Request a Quote
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h2 className="mb-5 font-sans text-sm font-semibold uppercase tracking-[0.16em] text-white">Our Services</h2>
          <ul className="space-y-3 text-sm">
            {SERVICES.map((service) => (
              <li key={service.slug}>
                <Link to={`/services/${service.slug}`} className="transition-colors hover:text-accent-300">
                  {service.title}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h2 className="mb-5 font-sans text-sm font-semibold uppercase tracking-[0.16em] text-white">Contact</h2>
          <ul className="space-y-4 text-sm">
            {settings.address && (
              <li className="flex gap-3">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-accent-300" aria-hidden="true" />
                <span>{settings.address}</span>
              </li>
            )}
            <li className="flex gap-3">
              <Phone className="mt-0.5 h-4 w-4 shrink-0 text-accent-300" aria-hidden="true" />
              <a href={telLink(phone)} className="transition-colors hover:text-accent-300">
                {phone}
              </a>
            </li>
            <li className="flex gap-3">
              <Mail className="mt-0.5 h-4 w-4 shrink-0 text-accent-300" aria-hidden="true" />
              <a href={mailLink(email)} className="break-all transition-colors hover:text-accent-300">
                {email}
              </a>
            </li>
            <li className="flex gap-3">
              <MessageCircle className="mt-0.5 h-4 w-4 shrink-0 text-accent-300" aria-hidden="true" />
              <a
                href={whatsappLink(whatsapp)}
                target="_blank"
                rel="noopener noreferrer"
                className="transition-colors hover:text-accent-300"
              >
                Chat on WhatsApp
              </a>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-primary-600">
        <div className="container-page flex flex-col gap-5 py-6 text-sm text-primary-300 md:flex-row md:items-center md:justify-between">
          <p>&copy; {year} {settings.company_name || "Fresh Culture Enterprises"}. All rights reserved.</p>
          <div className="flex items-center gap-2.5" aria-label="Developed by Stonez Digital">
            <img
              src="/stonez-digital-signature.png"
              alt="Stonez Digital"
              width="192"
              height="192"
              loading="lazy"
              className="h-12 w-12 rounded-full bg-white object-contain"
            />
            <p className="text-xs leading-tight text-primary-300">
              Developed by
              <span className="block font-semibold tracking-wide text-white">Stonez Digital</span>
            </p>
          </div>
          <div className="flex gap-6">
            <Link to="/privacy" className="transition-colors hover:text-accent-300">
              Privacy Policy
            </Link>
            <Link to="/terms" className="transition-colors hover:text-accent-300">
              Terms and Conditions
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
