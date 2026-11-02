import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Mail, MapPin, MessageCircle, Phone } from "lucide-react";
import { useSiteSettings } from "../../hooks/useSiteSettings";
import { DEFAULT_CONTACT_DETAILS, GOOGLE_MAP_EMBED_PREFIX, mailLink, telLink, whatsappLink } from "../../lib/contact";

export default function ContactDetails() {
  const { settings } = useSiteSettings();
  const phone = settings.phone || DEFAULT_CONTACT_DETAILS.phone;
  const email = settings.email || DEFAULT_CONTACT_DETAILS.email;
  const whatsapp = settings.whatsapp || DEFAULT_CONTACT_DETAILS.whatsapp;
  const mapSrc = settings.map_url?.startsWith(GOOGLE_MAP_EMBED_PREFIX) ? settings.map_url : null;

  return (
    <div className="space-y-8">
      <ul className="space-y-6">
        <ContactItem icon={Phone} label="Telephone">
          <a href={telLink(phone)} className="text-lg font-semibold text-primary-700 transition-colors hover:text-secondary-600">
            {phone}
          </a>
        </ContactItem>
        <ContactItem icon={Mail} label="Email">
          <a href={mailLink(email)} className="break-all font-semibold text-primary-700 transition-colors hover:text-secondary-600">
            {email}
          </a>
        </ContactItem>
        <ContactItem icon={MessageCircle} label="WhatsApp">
          <a
            href={whatsappLink(whatsapp)}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-primary-700 transition-colors hover:text-secondary-600"
          >
            Start a WhatsApp chat
          </a>
        </ContactItem>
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
