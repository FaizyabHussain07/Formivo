import { PLANS, PLAN_ORDER } from "@/lib/billing/plans";
import { siteConfig } from "@/config/site";
import { SITE_URL, canonicalUrl, SITE_SOCIAL_IMAGE } from "@/lib/seo";

/**
 * JSON-LD for structured data. Values are escaped so user-controlled strings can never
 * break out of the script element, and every field mirrors content that is visible on
 * the page. No invented ratings, counts or reviews.
 */
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(data).replace(/</g, "\\u003c"),
      }}
    />
  );
}

/**
 * Organization schema for the homepage and brand-level entity clarity.
 *
 * The logo and image now point at the real product assets: the real logo and the
 * static product social card.
 */
export function organizationSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "Formivo",
    url: canonicalUrl("/"),
    logo: `${SITE_URL}/formivo-logo.png`,
    image: SITE_SOCIAL_IMAGE.url,
    email: "faizyabdev@gmail.com",
    description:
      "A developer-first form backend and lead management platform for freelancers and web agencies managing client websites.",
    knowsAbout: [
      "HTML forms",
      "React forms",
      "Next.js forms",
      "form endpoint",
      "submission management",
    ],
    sameAs: [
      "https://formivo.faizyab.me",
      siteConfig.contactEmail.startsWith("mailto:")
        ? siteConfig.contactEmail
        : `mailto:${siteConfig.contactEmail}`,
    ],
  };
}

/**
 * WebSite schema for the homepage entity.
 *
 * Search engines and answer engines use this to anchor the site entity to the
 * organization and to the search action.
 */
export function websiteSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "Formivo",
    url: canonicalUrl("/"),
    inLanguage: "en",
    description: "Form backend and submission management for developers, freelancers and agencies.",
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${SITE_URL}/docs?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
    publisher: organizationSchema(),
  };
}

/**
 * SoftwareApplication schema for the product entity.
 *
 * Offers mirror src/lib/billing/plans.ts exactly, never a separate hardcoded price.
 */
export function softwareApplicationSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "Formivo",
    applicationCategory: "BusinessApplication",
    applicationSubCategory: "Form backend",
    operatingSystem: "Web",
    url: canonicalUrl("/"),
    description:
      "Connect an existing website form to one public endpoint, collect submissions, manage leads across client projects, and give each client a read-only portal.",
    featureList: [
      "One public form endpoint per form",
      "Validated, rate-limited submission intake",
      "Searchable submissions and lead statuses",
      "Per-form read-only client access",
      "CSV export on paid plans",
    ],
    offers: PLAN_ORDER.flatMap((key) => {
      const plan = PLANS[key];
      const base = {
        "@type": "Offer",
        priceCurrency: "USD",
        description: plan.description,
        url: canonicalUrl("/pricing"),
      };
      if (plan.priceYearly === 0) {
        return [{ ...base, name: `${plan.name} plan`, price: plan.priceMonthly }];
      }
      return [
        { ...base, name: `${plan.name} plan, monthly`, price: plan.priceMonthly },
        {
          ...base,
          name: `${plan.name} plan, yearly`,
          price: plan.priceYearly,
          description: `${plan.description} Billed yearly with two months free.`,
        },
      ];
    }),
  };
}

/** FAQ markup on the homepage and any page that renders the same question set. */
export function faqPageSchema(items: { question: string; answer: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  };
}

/**
 * WebPage schema for marketing pages that do not carry their own richer type.
 *
 * It anchors the page to the site and organization and includes the same social
 * image the page uses for sharing.
 */
export function webPageSchema({
  title,
  description,
  url,
  imageUrl,
}: {
  title: string;
  description: string;
  url: string;
  imageUrl: string;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: title,
    description,
    url,
    inLanguage: "en",
    isPartOf: { "@type": "WebSite", name: "Formivo", url: SITE_URL },
    publisher: organizationSchema(),
    image: imageUrl,
  };
}
