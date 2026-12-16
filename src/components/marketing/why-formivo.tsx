import { ArrowRight, Check, Minus } from "lucide-react";
import Link from "next/link";

import { Reveal } from "@/components/marketing/reveal";
import { SectionHeading } from "@/components/marketing/section-heading";
import { Container } from "@/components/ui/container";
import { cn } from "@/lib/utils/cn";

/**
 * Structural comparison only. Competitor columns describe common categories, not
 * named products, and nothing here is a claim about a specific vendor's current plan.
 */
const rows = [
  {
    label: "Where the submission lives",
    builder: "Inside the form builder's account",
    email: "An inbox, then maybe a spreadsheet",
    formivo: "A stored record attached to one form",
    formivoGood: true,
  },
  {
    label: "Client access",
    builder: "Depends on the tool's seat model",
    email: "Forward the notification email",
    formivo: "Read-only viewer scoped to one form",
    formivoGood: true,
  },
  {
    label: "Credential in the browser",
    builder: "Depends on the provider",
    email: "Often an access key in markup",
    formivo: "None; the endpoint is public by design",
    formivoGood: true,
  },
  {
    label: "Finding an old enquiry",
    builder: "Varies by tool",
    email: "Search the inbox",
    formivo: "Search, filter and status per lead",
    formivoGood: true,
  },
  {
    label: "Export",
    builder: "Depends on the plan",
    email: "Forwarded copies only",
    formivo: "CSV on paid plans",
    formivoGood: true,
  },
  {
    label: "What you keep maintaining",
    builder: "A form builder and its limits",
    email: "An inbox and a separate sheet",
    formivo: "The form you already built",
    formivoGood: true,
  },
];

export function WhyFormivo() {
  return (
    <section id="why-formivo" className="border-b border-border bg-surface-muted/30">
      <Container className="flex flex-col gap-10 py-20 sm:py-24">
        <Reveal>
          <SectionHeading
            eyebrow="Why Formivo"
            title="You already built the form. Keep it."
            description="Formivo adds the part that is missing after the submit button: storage, search, lead status and client access. It does not replace your design or lock it to a builder."
            actions={
              <Link
                href="/compare"
                className="inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline"
              >
                Compare in detail
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            }
          />
        </Reveal>

        <Reveal delay={80}>
          <div className="scroll-x-auto scrollbar-thin rounded-xl border border-border bg-surface">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border">
                    <th
                      scope="col"
                      className="w-[26%] px-4 py-4 text-[11px] font-semibold tracking-[0.12em] text-foreground-muted uppercase"
                    >
                      Capability
                    </th>
                    <th
                      scope="col"
                      className="px-4 py-4 text-[12px] font-semibold text-foreground-secondary"
                    >
                      Form builder
                    </th>
                    <th
                      scope="col"
                      className="px-4 py-4 text-[12px] font-semibold text-foreground-secondary"
                    >
                      Email forwarding
                    </th>
                    <th
                      scope="col"
                      className="relative bg-accent-subtle/40 px-4 py-4 text-[12px] font-semibold text-accent-hover"
                    >
                      Formivo
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.label} className="border-b border-border last:border-b-0">
                      <th scope="row" className="px-4 py-4 font-medium text-foreground">
                        {row.label}
                      </th>
                      <td className="px-4 py-4 text-foreground-muted">{row.builder}</td>
                      <td className="px-4 py-4 text-foreground-muted">{row.email}</td>
                      <td
                        className={cn(
                          "bg-accent-subtle/25 px-4 py-4 text-foreground",
                          row.formivoGood && "font-medium",
                        )}
                      >
                        <span className="flex items-start gap-2">
                          <Check
                            className="mt-0.5 size-4 shrink-0 text-accent"
                            aria-hidden="true"
                          />
                          {row.formivo}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </Reveal>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="flex items-center gap-2 text-[11.5px] leading-5 text-foreground-muted">
            <Minus className="size-3.5 shrink-0" aria-hidden="true" />
            Category descriptions only. Specific tools vary; the comparison pages list published
            facts with sources.
          </p>
          <div className="flex items-center gap-4 text-sm">
            <Link href="/compare" className="font-medium text-accent hover:underline">
              Comparisons
            </Link>
            <Link href="/alternatives" className="text-foreground-secondary hover:text-foreground">
              Alternatives
            </Link>
          </div>
        </div>
      </Container>
    </section>
  );
}
