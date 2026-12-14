import { ArrowRight, Check, X } from "lucide-react";
import Link from "next/link";

import { Reveal } from "@/components/marketing/reveal";
import { SectionHeading } from "@/components/marketing/section-heading";
import { Container } from "@/components/ui/container";

const rows = [
  {
    topic: "Form handling",
    without: "Storage, validation and retries rebuilt for every project.",
    with: "The form you built posts to one stable endpoint.",
  },
  {
    topic: "Storage",
    without: "A notification email that is read once and then archived.",
    with: "Every submission stored as a complete, searchable record.",
  },
  {
    topic: "Follow-up",
    without: "A spreadsheet, a note, or whoever remembers the thread.",
    with: "Lead statuses from New through Contacted, Qualified and Converted.",
  },
  {
    topic: "Client updates",
    without: "Forwarding enquiries and answering “what came in?” by email.",
    with: "A read-only portal for the one form you shared.",
  },
  {
    topic: "Per-project setup",
    without: "A different form service and a different login each time.",
    with: "One workspace across every client website you manage.",
  },
] as const;

export function ProblemSection() {
  return (
    <section id="problem" className="border-b border-border bg-surface">
      <Container className="flex flex-col gap-10 py-20 sm:py-24">
        <Reveal>
          <SectionHeading
            eyebrow="The gap"
            title="A form is a moment. The lead is the relationship."
            description="Collecting an enquiry is the easy part. Keeping it, organizing it, following up, and getting it to the right client is where the workflow usually falls apart."
          />
        </Reveal>

        <Reveal>
          <div className="grid gap-4 lg:grid-cols-2 lg:gap-5">
            <article className="flex flex-col overflow-hidden rounded-2xl border border-border bg-surface-muted/40">
              <header className="flex items-center justify-between gap-3 border-b border-border px-5 py-4">
                <div className="flex items-center gap-2.5">
                  <IconCircle tone="muted">
                    <X className="size-3.5" aria-hidden="true" />
                  </IconCircle>
                  <div>
                    <p className="text-[13.5px] font-semibold text-foreground">Without Formivo</p>
                    <p className="font-mono text-[9px] tracking-[0.12em] text-foreground-muted uppercase">
                      Manual and scattered
                    </p>
                  </div>
                </div>
                <span className="hidden font-mono text-[9px] text-foreground-muted sm:block">
                  5 stages
                </span>
              </header>

              <ul className="flex flex-1 flex-col divide-y divide-border">
                {rows.map((row) => (
                  <li key={row.topic} className="flex gap-3 px-5 py-3.5">
                    <X
                      className="mt-0.5 size-3.5 shrink-0 text-foreground-muted"
                      aria-hidden="true"
                    />
                    <div className="min-w-0">
                      <p className="font-mono text-[9px] tracking-[0.1em] text-foreground-muted uppercase">
                        {row.topic}
                      </p>
                      <p className="mt-1 text-[12.5px] leading-5 text-foreground-secondary">
                        {row.without}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </article>

            <article className="relative flex flex-col overflow-hidden rounded-2xl border border-accent/30 bg-surface">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-[radial-gradient(ellipse_at_50%_0%,rgb(45_212_191/0.12),transparent_70%)]"
              />
              <header className="relative flex items-center justify-between gap-3 border-b border-border px-5 py-4">
                <div className="flex items-center gap-2.5">
                  <IconCircle tone="accent">
                    <Check className="size-3.5" aria-hidden="true" />
                  </IconCircle>
                  <div>
                    <p className="text-[13.5px] font-semibold text-foreground">With Formivo</p>
                    <p className="font-mono text-[9px] tracking-[0.12em] text-accent uppercase">
                      One workspace
                    </p>
                  </div>
                </div>
                <span className="hidden rounded-full border border-accent/25 bg-accent-subtle px-2 py-0.5 text-[9px] font-medium text-accent sm:block">
                  3 steps
                </span>
              </header>

              <ul className="relative flex flex-1 flex-col divide-y divide-border">
                {rows.map((row) => (
                  <li key={row.topic} className="flex gap-3 px-5 py-3.5">
                    <Check className="mt-0.5 size-3.5 shrink-0 text-accent" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="font-mono text-[9px] tracking-[0.1em] text-foreground-muted uppercase">
                        {row.topic}
                      </p>
                      <p className="mt-1 text-[12.5px] leading-5 text-foreground">{row.with}</p>
                    </div>
                  </li>
                ))}
              </ul>

              <div className="relative border-t border-border px-5 py-3.5">
                <Link
                  href="/how-it-works"
                  className="inline-flex items-center gap-1 text-[12.5px] font-medium text-accent transition-colors hover:text-accent-hover"
                >
                  See how the three steps work
                  <ArrowRight className="size-3.5" aria-hidden="true" />
                </Link>
              </div>
            </article>
          </div>
        </Reveal>

        <p className="max-w-3xl text-[13px] leading-6 text-foreground-secondary">
          Formivo does not pretend to be a CRM or an enterprise sales suite. It solves the
          submission-to-client handoff and leaves the rest of your stack alone.
        </p>
      </Container>
    </section>
  );
}

function IconCircle({ tone, children }: { tone: "accent" | "muted"; children: React.ReactNode }) {
  return (
    <span
      className={
        tone === "accent"
          ? "flex size-8 items-center justify-center rounded-lg border border-accent/30 bg-accent-subtle text-accent"
          : "flex size-8 items-center justify-center rounded-lg border border-border bg-surface text-foreground-muted"
      }
    >
      {children}
    </span>
  );
}
