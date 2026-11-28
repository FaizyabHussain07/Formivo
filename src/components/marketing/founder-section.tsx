import { ArrowRight, ArrowUpRight, Check, ExternalLink } from "lucide-react";
import Link from "next/link";

import { Reveal } from "@/components/marketing/reveal";
import { Container } from "@/components/ui/container";
import { founder } from "@/config/founder";

const principles = [
  "Independent product, built in the open",
  "Focused on submissions, leads and client access",
  "No claim of being a CRM or an enterprise sales suite",
];

export function FounderSection() {
  return (
    <section id="founder" className="border-b border-border bg-surface-muted/40">
      <Container className="grid gap-10 py-20 sm:py-24 lg:grid-cols-[1.15fr_0.85fr] lg:gap-16">
        <Reveal>
          <div className="flex flex-col items-start">
            <span className="eyebrow">From the founder</span>
            <h2 className="mt-5 max-w-2xl text-3xl leading-[1.12] font-semibold tracking-[-0.025em] text-balance text-foreground sm:text-4xl lg:text-[2.65rem]">
              Built by a developer who needed the workflow to work.
            </h2>
            <p className="mt-6 max-w-2xl text-[15px] leading-7 text-foreground-secondary">
              Formivo started with a practical question: what happens after someone submits a
              website contact form? Too often the answer was an inbox, a spreadsheet and a follow-up
              nobody owned.
            </p>
            <p className="mt-3 max-w-2xl text-[15px] leading-7 text-foreground-secondary">
              I built Formivo to make that process simpler for developers and agencies managing
              client websites. It is not a replacement for the form you already designed. It handles
              what comes after it.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-border pt-5">
              <Link
                href="/about"
                className="inline-flex items-center gap-1 text-sm font-medium text-accent transition-colors hover:text-accent-hover"
              >
                Read the full story
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
              {founder.launchPostUrl ? (
                <a
                  href={founder.launchPostUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[12.5px] font-medium text-foreground-secondary transition-colors hover:text-foreground"
                >
                  Launch post
                  <ExternalLink className="size-3" aria-hidden="true" />
                </a>
              ) : null}
            </div>
          </div>
        </Reveal>

        <Reveal delay={100}>
          <aside className="flex h-full flex-col justify-between gap-6 rounded-2xl border border-border bg-surface p-6 sm:p-7">
            <div className="flex items-center gap-3.5">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-brand-ink font-mono text-[13px] font-semibold text-brand-mint">
                {founder.initials}
              </span>
              <div className="flex min-w-0 flex-col">
                <span className="text-[14px] font-semibold text-foreground">{founder.name}</span>
                <span className="text-[11.5px] text-foreground-muted">{founder.role}</span>
                <a
                  href={founder.portfolioUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-0.5 inline-flex items-center gap-1 text-[11.5px] font-medium text-foreground-secondary underline-offset-2 hover:text-foreground hover:underline"
                >
                  faizyab.me
                  <ArrowUpRight className="size-3" aria-hidden="true" />
                </a>
              </div>
            </div>

            <ul className="flex flex-col gap-3 border-t border-border pt-5">
              {principles.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-2.5 text-[12.5px] leading-6 text-foreground-secondary"
                >
                  <Check className="mt-0.5 size-3.5 shrink-0 text-accent" aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>

            <p className="border-t border-border pt-4 font-mono text-[10px] tracking-[0.12em] text-foreground-muted uppercase">
              One product. No invented customer logos.
            </p>
          </aside>
        </Reveal>
      </Container>
    </section>
  );
}
