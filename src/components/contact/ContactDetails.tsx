import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { useSiteSettings } from "../../hooks/useSiteSettings";
import { GOOGLE_MAP_EMBED_PREFIX, mailLink, telLink, whatsappLink } from "../../lib/contact";

export default function ContactDetails() {
  const { settings } = useSiteSettings();
  const mapSrc = settings.map_url?.startsWith(GOOGLE_MAP_EMBED_PREFIX) ? settings.map_url : null;

  return (
    <div className="space-y-8">
      <ul className="space-y-6">
        {settings.phone && (
          <ContactItem icon={Phone} label="Telephone">
            <a href={telLink(settings.phone)} className="text-lg font-semibold text-primary-700 transition-colors hover:text-secondary-600">
              {settings.phone}
            </a>
          </ContactItem>
        )}
        {settings.email && (
          <ContactItem icon={Mail} label="Email">
            <a href={mailLink(settings.email)} className="break-all font-semibold text-primary-700 transition-colors hover:text-secondary-600">
              {settings.email}
            </a>
          </ContactItem>
        )}
        {settings.whatsapp && (
          <ContactItem icon={MessageCircle} label="WhatsApp">
            <a
              href={whatsappLink(settings.whatsapp)}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-primary-700 transition-colors hover:text-secondary-600"
            >
              Start a WhatsApp chat
            </a>
          </ContactItem>
        )}
        {settings.address && (
          <ContactItem icon={MapPin} label="Office address">
            <p className="text-neutral-700">{settings.address}</p>
          </ContactItem>
        )}
      </ul>

      {mapSrc && (
        <iframe
          title="Map showing our office location"
          src={mapSrc}
          className="h-72 w-full rounded-xl border-0 shadow-sm"
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
          allowFullScreen
        />
      )}

      <p className="text-sm text-neutral-500">
        Looking for a quotation?{" "}
        <Link to="/quote" className="font-semibold text-primary-700 underline underline-offset-2 hover:text-secondary-600">
          Use the quote request form
        </Link>
        .
      </p>
    </div>
  );
}

function ContactItem({
  icon: Icon,
  label,
  children,
}: {
  icon: typeof Phone;
  label: string;
  children: ReactNode;
}) {
  return (
    <li className="flex gap-4">
      <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-secondary-50 text-secondary-600">
        <Icon className="h-5 w-5" aria-hidden="true" />
      </span>
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-neutral-500">{label}</p>
        <div className="mt-1">{children}</div>
      </div>
    </li>
  );
}
