import { ArrowRight } from "lucide-react";
import Link from "next/link";

import { Reveal } from "@/components/marketing/reveal";
import { SectionHeading } from "@/components/marketing/section-heading";
import { Container } from "@/components/ui/container";

const capabilities = [
  {
    index: "01",
    label: "Connect",
    title: "Keep the form you built.",
    body: "Point the existing form at one stable endpoint. Your markup, styling and validation stay exactly where they are.",
    facts: ["Form-encoded, multipart or JSON", "No API key in the browser"],
    href: "/guides",
    linkLabel: "Integration guides",
  },
  {
    index: "02",
    label: "Collect",
    title: "Intake that holds up.",
    body: "Every submission is validated, rate limited, checked against the plan and stored with its full payload.",
    facts: ["256 KB body cap", "Honeypot and per-IP limits"],
    href: "/docs/api",
    linkLabel: "Endpoint contract",
  },
  {
    index: "03",
    label: "Manage",
    title: "A record, not an email.",
    body: "Read the submission as it was sent, search across contact fields and move each lead through the status that matches reality.",
    facts: ["New → Contacted → Qualified", "Filter, search, CSV export"],
    href: "/docs/submissions",
    linkLabel: "Lead management",
  },
  {
    index: "04",
    label: "Share",
    title: "Client access, scoped.",
    body: "Invite a client to one form. They get a read-only view of their enquiries and nothing else in your workspace.",
    facts: ["One form per invitation", "Revocable on the next request"],
    href: "/docs/client-portal",
    linkLabel: "Client access",
  },
];

export function CapabilityMatrix() {
  return (
    <section id="product" className="scroll-mt-20 border-b border-border bg-surface">
      <Container className="flex flex-col gap-10 py-20 sm:py-24">
        <SectionHeading
          eyebrow="The product"
          title="Everything after the form."
          description="Four parts, one pipeline. Formivo is not a form builder and not a CRM: it is the submission layer between your website and the client who needs the lead."
        />

        <div className="grid gap-px border border-border bg-border sm:grid-cols-2 lg:grid-cols-4">
          {capabilities.map((capability) => (
            <Reveal key={capability.label} className="h-full">
              <div className="flex h-full flex-col gap-4 bg-surface p-6">
                <div className="flex items-center justify-between font-mono text-[10px] tracking-[0.14em] text-foreground-muted uppercase">
                  <span>{capability.index}</span>
                  <span>{capability.label}</span>
                </div>
                <h3 className="text-[17px] leading-snug font-semibold tracking-[-0.015em] text-foreground">
                  {capability.title}
                </h3>
                <p className="text-[13px] leading-6 text-foreground-secondary">{capability.body}</p>
                <ul className="mt-auto flex flex-col gap-1.5 border-t border-border pt-4">
                  {capability.facts.map((fact) => (
                    <li key={fact} className="font-mono text-[10.5px] text-foreground-muted">
                      {fact}
                    </li>
                  ))}
                </ul>
                <Link
                  href={capability.href}
                  className="inline-flex items-center gap-1 text-[12px] font-medium text-accent transition-colors hover:text-accent-hover"
                >
                  {capability.linkLabel}
                  <ArrowRight className="size-3" aria-hidden="true" />
                </Link>
              </div>
            </Reveal>
          ))}
        </div>
      </Container>
    </section>
  );
}
