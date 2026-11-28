import { ArrowUpRight, Check, ExternalLink } from "lucide-react";
import Link from "next/link";

import { Reveal } from "@/components/marketing/reveal";
import { SectionHeading } from "@/components/marketing/section-heading";
import { Container } from "@/components/ui/container";
import {
  COMMUNITY_DISCLAIMER,
  COMMUNITY_QUOTES,
  FOUNDER_RESPONSE,
  FOUNDER_STANCE,
  communitySources,
} from "@/config/community";

const quotedNames = [
  "Tehseen Shahzad",
  "Talha Umair",
  "Muhammad Rizwan",
  "Muhammad Zahid",
  "Abdul Rafay",
  "@uxbyissa",
];

const quotes = quotedNames
  .map((name) => COMMUNITY_QUOTES.find((quote) => quote.name === name))
  .filter((quote): quote is (typeof COMMUNITY_QUOTES)[number] => Boolean(quote));

const shipped = [
  "Collecting submissions and storing every lead",
  "Lead statuses and a searchable workspace",
  "Read-only client access, scoped per form",
];

export function CommunityFeedback() {
  return (
    <section id="community" className="border-b border-border bg-surface">
      <Container className="flex flex-col gap-10 py-20 sm:py-24">
        <div className="flex flex-col gap-6">
          <Reveal>
            <SectionHeading
              eyebrow="In conversation"
              title="This is what developers told me."
              description="I asked how teams handle form submissions across client websites, then launched Formivo and kept the thread open. These replies are quoted as written, including the parts that are still unfinished."
              titleClassName="max-w-3xl"
            />
          </Reveal>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <a
              href={communitySources.launch}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-[12px] text-foreground-secondary underline-offset-4 transition-colors hover:text-foreground hover:underline"
            >
              LinkedIn launch discussion
              <ExternalLink className="size-3" aria-hidden="true" />
            </a>
            <a
              href={communitySources.productHunt}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-[12px] text-foreground-secondary underline-offset-4 transition-colors hover:text-foreground hover:underline"
            >
              Product Hunt discussion on X
              <ExternalLink className="size-3" aria-hidden="true" />
            </a>
            <span className="inline-flex items-center gap-1.5 text-[12px] text-foreground-muted">
              Pre-launch LinkedIn discussion
            </span>
          </div>
        </div>

        <ul className="grid gap-px border border-border bg-border sm:grid-cols-2 lg:grid-cols-3">
          {quotes.map((quote, index) => (
            <li key={quote.name} className="bg-surface">
              <Reveal delay={index * 40} className="h-full">
                <figure className="flex h-full flex-col gap-4 p-6">
                  <span className="font-mono text-[9px] tracking-[0.14em] text-foreground-muted uppercase">
                    {quote.group === "x" ? "On X" : "On LinkedIn"} · {quote.label}
                  </span>
                  <blockquote className="text-[13.5px] leading-6 text-foreground">
                    “{quote.quote}”
                  </blockquote>
                  <figcaption className="mt-auto border-t border-border pt-3">
                    <span className="block text-[12px] font-medium text-foreground">
                      {quote.name}
                    </span>
                    <span className="block text-[10.5px] leading-4 text-foreground-muted">
                      {quote.role}
                    </span>
                    {quote.sourceUrl ? (
                      <a
                        href={quote.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1 inline-flex items-center gap-1 text-[10px] text-foreground-muted underline-offset-2 hover:text-foreground hover:underline"
                      >
                        {quote.sourceLabel}
                        <ExternalLink className="size-2.5" aria-hidden="true" />
                      </a>
                    ) : (
                      <span className="mt-1 block text-[10px] text-foreground-muted">
                        {quote.sourceLabel}
                      </span>
                    )}
                  </figcaption>
                </figure>
              </Reveal>
            </li>
          ))}
        </ul>

        <Reveal>
          <div className="grid gap-px border border-border bg-border lg:grid-cols-[1.1fr_0.9fr]">
            <div className="bg-surface p-6 sm:p-8">
              <div className="flex items-center justify-between gap-3">
                <span className="eyebrow">Founder response</span>
                <a
                  href={FOUNDER_RESPONSE.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] text-foreground-muted hover:text-foreground"
                >
                  Source
                  <ExternalLink className="size-2.5" aria-hidden="true" />
                </a>
              </div>
              <blockquote className="mt-4 max-w-xl text-xl leading-8 font-medium tracking-[-0.015em] text-balance text-foreground">
                “{FOUNDER_RESPONSE.quote}”
              </blockquote>
              <p className="mt-5 border-t border-border pt-4 text-[11px] leading-5 text-foreground-muted">
                {FOUNDER_RESPONSE.verified}
              </p>
            </div>

            <div className="bg-surface p-6 sm:p-8">
              <p className="font-mono text-[9.5px] tracking-[0.14em] text-foreground-muted uppercase">
                Live today
              </p>
              <ul className="mt-4 flex flex-col gap-2.5">
                {shipped.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2.5 text-[12.5px] text-foreground-secondary"
                  >
                    <Check className="mt-0.5 size-3.5 shrink-0 text-accent" aria-hidden="true" />
                    {item}
                  </li>
                ))}
              </ul>
              <p className="mt-5 border-t border-border pt-4 text-[12px] leading-6 text-foreground-secondary">
                {FOUNDER_STANCE}
              </p>
              <Link
                href="/about"
                className="mt-4 inline-flex items-center gap-1 text-[12px] font-medium text-accent hover:underline"
              >
                Why Formivo exists
                <ArrowUpRight className="size-3" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </Reveal>

        <p className="max-w-3xl text-[11px] leading-5 text-foreground-muted">
          {COMMUNITY_DISCLAIMER}
        </p>
      </Container>
    </section>
  );
}
