import { JsonLd } from "@/components/marketing/structured-data";
import { SITE_URL, canonicalUrl } from "@/lib/seo";

/**
 * TechArticle + BreadcrumbList for a documentation page. The article URL is the
 * canonical one used by the page metadata, so the two never disagree.
 */
export function DocStructuredData({
  href,
  title,
  description,
  keywords,
}: {
  href: string;
  title: string;
  description: string;
  keywords?: string[];
}) {
  const url = canonicalUrl(href);

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "TechArticle",
          headline: title,
          description,
          url,
          mainEntityOfPage: { "@type": "WebPage", "@id": url },
          inLanguage: "en",
          ...(keywords && keywords.length > 0 ? { keywords: keywords.join(", ") } : {}),
          isPartOf: {
            "@type": "WebSite",
            name: "Formivo Docs",
            url: canonicalUrl("/docs"),
          },
          publisher: {
            "@type": "Organization",
            name: "Formivo",
            url: SITE_URL,
          },
        }}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement:
            href === "/docs"
              ? [{ "@type": "ListItem", position: 1, name: "Documentation", item: url }]
              : [
                  {
                    "@type": "ListItem",
                    position: 1,
                    name: "Documentation",
                    item: canonicalUrl("/docs"),
                  },
                  { "@type": "ListItem", position: 2, name: title, item: url },
                ],
        }}
      />
    </>
  );
}
