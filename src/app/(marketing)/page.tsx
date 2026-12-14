import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { AudienceSecurity } from "@/components/marketing/audience-security";
import { AiAgentSection } from "@/components/marketing/ai-agent-section";
import { ClientAccessSection } from "@/components/marketing/client-access-section";
import { CommunityFeedback } from "@/components/marketing/community-feedback";
import { Faq, faqItems } from "@/components/marketing/faq";
import { FinalCta } from "@/components/marketing/final-cta";
import { HomeHero } from "@/components/marketing/home-hero";
import { IntegrationBand } from "@/components/marketing/integration-band";
import { IntegrationLogos } from "@/components/marketing/integration-logos";
import { PricingPreview } from "@/components/marketing/pricing-preview";
import { ProblemSection } from "@/components/marketing/problem-section";
import { Reveal } from "@/components/marketing/reveal";
import { ScrollStack } from "@/components/marketing/scroll-stack";
import { WhyFormivo } from "@/components/marketing/why-formivo";
import {
  JsonLd,
  faqPageSchema,
  organizationSchema,
  softwareApplicationSchema,
  webPageSchema,
  websiteSchema,
} from "@/components/marketing/structured-data";
import { Container } from "@/components/ui/container";
import { SITE_SOCIAL_IMAGE, SITE_URL } from "@/lib/seo";

const title = "Form Backend for Developers & Agencies | Formivo";
const description =
  "Connect HTML, React and Next.js forms to Formivo. Collect submissions, manage leads and give clients their own private portal. Start free.";

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: `${SITE_URL}/` },
  keywords: [
    "form backend for developers",
    "form backend",
    "html form backend",
    "form submission backend",
    "form backend for agencies",
    "form backend for freelancers",
    "website form submission management",
    "form backend for React",
    "form backend for Next.js",
    "client portal for web agencies",
    "lead management for website forms",
    "contact form backend",
    "form submission management software",
  ],
  openGraph: {
    type: "website",
    locale: "en_US",
    siteName: "Formivo",
    title,
    description,
    url: `${SITE_URL}/`,
    images: [SITE_SOCIAL_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: [SITE_SOCIAL_IMAGE],
  },

  robots: { index: true, follow: true },
};

export default function HomePage() {
  return (
    <>
      <JsonLd data={organizationSchema()} />
      <JsonLd data={websiteSchema()} />
      <JsonLd data={softwareApplicationSchema()} />
      <JsonLd data={faqPageSchema(faqItems)} />
      <JsonLd
        data={webPageSchema({
          title,
          description,
          url: `${SITE_URL}/`,
          imageUrl: SITE_SOCIAL_IMAGE.url,
        })}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
          ],
        }}
      />

      <HomeHero />
      <ProblemSection />
      <ScrollStack />
      <ClientAccessSection />
      <IntegrationLogos />
      <IntegrationBand />
      <AiAgentSection />
      <WhyFormivo />
      <AudienceSecurity />
      <PricingPreview />
      <CommunityFeedback />

      <section id="faq" className="border-b border-border bg-surface-muted/40">
        <Container className="grid gap-8 py-20 sm:py-24 lg:grid-cols-[0.8fr_1.2fr] lg:gap-14">
          <Reveal>
            <div className="lg:sticky lg:top-24 lg:self-start">
              <span className="eyebrow">FAQ</span>
              <h2 className="mt-4 max-w-md text-3xl leading-[1.14] font-semibold tracking-[-0.022em] text-balance text-foreground sm:text-[2.1rem]">
                Questions developers ask about Formivo.
              </h2>
              <p className="mt-4 max-w-md text-[14px] leading-7 text-foreground-secondary">
                Direct answers, including the things Formivo does not do yet. If something is still
                unclear, ask us. A real person replies.
              </p>
              <div className="mt-5 flex items-center gap-3">
                <Link
                  href="/contact"
                  className="inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline"
                >
                  Contact the team
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </Link>
                <span aria-hidden="true" className="text-border-strong">
                  ·
                </span>
                <Link
                  href="/docs"
                  className="text-sm text-foreground-secondary hover:text-foreground"
                >
                  Read the docs
                </Link>
              </div>
            </div>
          </Reveal>
          <Reveal delay={80}>
            <Faq />
          </Reveal>
        </Container>
      </section>

      <FinalCta />
    </>
  );
}
