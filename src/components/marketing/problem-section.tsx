import { Check, Minus } from "lucide-react";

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
];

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
          <div className="overflow-hidden border border-border">
            <div className="hidden border-b border-border bg-surface-muted/50 lg:grid lg:grid-cols-[0.7fr_1fr_1fr]">
              <p className="px-6 py-3 font-mono text-[9.5px] tracking-[0.14em] text-foreground-muted uppercase">
                Stage
              </p>
              <p className="border-l border-border px-6 py-3 font-mono text-[9.5px] tracking-[0.14em] text-foreground-muted uppercase">
                Without a form backend
              </p>
              <p className="border-l border-border px-6 py-3 font-mono text-[9.5px] tracking-[0.14em] text-accent uppercase">
                With Formivo
              </p>
            </div>

            <ul className="divide-y divide-border">
              {rows.map((row) => (
                <li
                  key={row.topic}
                  className="grid gap-3 bg-surface p-5 sm:p-6 lg:grid-cols-[0.7fr_1fr_1fr] lg:gap-0 lg:p-0"
                >
                  <div className="lg:px-6 lg:py-5">
                    <p className="text-[13.5px] font-medium text-foreground">{row.topic}</p>
                  </div>

                  <div className="flex gap-2.5 lg:border-l lg:border-border lg:px-6 lg:py-5">
                    <Minus
                      className="mt-0.5 size-3.5 shrink-0 text-foreground-muted"
                      aria-hidden="true"
                    />
                    <div>
                      <span className="mb-0.5 block font-mono text-[9px] tracking-[0.12em] text-foreground-muted uppercase lg:hidden">
                        Without
                      </span>
                      <p className="text-[12.5px] leading-6 text-foreground-secondary">
                        {row.without}
                      </p>
                    </div>
                  </div>

                  <div className="flex gap-2.5 lg:border-l lg:border-border lg:px-6 lg:py-5">
                    <Check className="mt-0.5 size-3.5 shrink-0 text-accent" aria-hidden="true" />
                    <div>
                      <span className="mb-0.5 block font-mono text-[9px] tracking-[0.12em] text-accent uppercase lg:hidden">
                        With Formivo
                      </span>
                      <p className="text-[12.5px] leading-6 text-foreground">{row.with}</p>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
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
