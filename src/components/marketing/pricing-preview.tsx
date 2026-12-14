import { ArrowRight, Check } from "lucide-react";
import Link from "next/link";

import { PricingPlans } from "@/components/billing/pricing-plans";
import { Reveal } from "@/components/marketing/reveal";
import { SectionHeading } from "@/components/marketing/section-heading";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { getPaymentAvailability } from "@/lib/billing/availability";
import { getBillingConfig } from "@/lib/billing/polar";

/**
 * Prices and limits come from the same plan configuration the application and
 * structure data use. Nothing here is typed by hand, so the marketing page cannot
 * drift away from what the product actually enforces.
 */
export function PricingPreview() {
  const payments = getPaymentAvailability();
  const billing = getBillingConfig();

  return (
    <section id="pricing" className="scroll-mt-20 border-b border-border bg-surface">
      <Container className="flex flex-col gap-10 py-20 sm:py-24">
        <Reveal>
          <SectionHeading
            eyebrow="Pricing"
            title="Start simple. Grow with your projects."
            description="Every plan includes the same public endpoints, validation and abuse protection. You pay for more forms, submissions and client viewers. Pay monthly or yearly; yearly billing includes two months free."
            actions={
              <Link
                href="/pricing#compare"
                className="inline-flex items-center gap-1 text-sm font-medium text-accent transition-colors hover:text-accent-hover"
              >
                Compare every limit
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            }
          />
        </Reveal>

        <Reveal delay={60}>
          <div className="flex flex-col gap-4 rounded-2xl border border-accent/25 bg-accent-subtle/25 p-5 sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:p-6">
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-[14px] font-semibold tracking-tight text-foreground">
                <span className="flex size-5 items-center justify-center rounded-full border border-accent/30 bg-surface text-accent">
                  <Check className="size-3" aria-hidden="true" />
                </span>
                Start for free, no card required.
              </p>
              <p className="mt-1.5 text-[12.5px] leading-6 text-foreground-secondary">
                The Free plan includes one form, 100 submissions a month and one client view. Move
                to a paid plan when a project needs more.
              </p>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2">
              <ButtonLink href="/signup" size="sm">
                Start for free
              </ButtonLink>
              <Link
                href="/pricing#plans"
                className="inline-flex items-center gap-1 text-sm font-medium text-accent transition-colors hover:text-accent-hover"
              >
                Compare the Free plan
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </Reveal>

        <Reveal delay={80}>
          <PricingPlans
            includeFree={false}
            yearlyAvailable={billing.yearlyConfigured}
            checkoutEnabled={payments.checkoutEnabled}
            checkoutLabel={payments.checkoutEnabled ? undefined : "Coming soon"}
          />
        </Reveal>

        <p className="text-[11px] leading-5 text-foreground-muted">
          Monthly submission allowances reset on the subscription anniversary for paid plans, and on
          the 1st of each month in UTC on Free. Existing submissions are retained when a limit is
          reached.
        </p>
      </Container>
    </section>
  );
}
