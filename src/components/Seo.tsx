import { Helmet } from "react-helmet-async";
import { COMPANY_NAME, SITE_URL } from "../data/site";

const BRAND_LOGO =
  "https://freshcultureenterprises.com.ng/WhatsApp%20Image%202026-11-08%20at%206.49.54%20AM.jpeg?v=20261109-brand";

interface SeoProps {
  title: string;
  description: string;
  path: string;
  image?: string;
  noIndex?: boolean;
  structuredData?: Record<string, unknown>;
}

export default function Seo({ title, description, path, image, noIndex = false, structuredData }: SeoProps) {
  const canonical = `${SITE_URL}${path}`;
  const imageUrl = image ?? BRAND_LOGO;

  return (
    <Helmet>
      <title>{title}</title>
      <meta name="description" content={description} />
      <link rel="canonical" href={canonical} />
      <meta name="robots" content={noIndex ? "noindex, nofollow" : "index, follow"} />
      <meta property="og:type" content="website" />
      <meta property="og:site_name" content={COMPANY_NAME} />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta property="og:url" content={canonical} />
      <meta property="og:image" content={imageUrl} />
      <meta property="og:image:alt" content={`${COMPANY_NAME} brand logo`} />
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={title} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={imageUrl} />
      {structuredData && <script type="application/ld+json">{JSON.stringify(structuredData)}</script>}
    </Helmet>
  );
}
