import { ArrowRight, ArrowUpRight, Check, Lock, Mail, UserPlus } from "lucide-react";
import Link from "next/link";

import { Reveal } from "@/components/marketing/reveal";
import { SectionHeading } from "@/components/marketing/section-heading";
import { Badge } from "@/components/ui/badge";
import { Container } from "@/components/ui/container";
import { cn } from "@/lib/utils/cn";

const steps = [
  {
    number: "01",
    title: "Connect",
    caption: "Your markup",
    body: "Add your Formivo endpoint to the form you already built. One action attribute, no SDK and no server to deploy.",
    visual: (
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-1" aria-hidden="true">
            <span className="size-1.5 rounded-full bg-border-strong" />
            <span className="size-1.5 rounded-full bg-border-strong" />
            <span className="size-1.5 rounded-full bg-border-strong" />
          </span>
          <span className="font-mono text-[9.5px] text-foreground-muted">contact.html</span>
        </div>
        <pre className="overflow-x-auto rounded-lg bg-[#0a1f26] p-3 font-mono text-[10px] leading-relaxed text-slate-300">
          <code>
            <span className="text-slate-500">{"<form"}</span>
            {"\n  "}
            <span className="text-teal-300">action</span>
            <span className="text-slate-500">=</span>
            <span className="text-emerald-300">&quot;/api/f/frm_2c9a&quot;</span>
            {"\n  "}
            <span className="text-teal-300">method</span>
            <span className="text-slate-500">=</span>
            <span className="text-emerald-300">&quot;POST&quot;</span>
            <span className="text-slate-500">{">"}</span>
            {"\n  "}
            <span className="text-slate-500">{"<!-- your fields -->"}</span>
            {"\n"}
            <span className="text-slate-500">{"</form>"}</span>
          </code>
        </pre>
        <div className="flex items-center gap-2 rounded-lg border border-border bg-surface px-2.5 py-1.5">
          <span className="rounded border border-accent/25 bg-accent-subtle px-1.5 py-0.5 font-mono text-[8.5px] font-semibold text-accent">
            POST
          </span>
          <code className="truncate font-mono text-[9.5px] text-foreground-secondary">
            formivo.faizyab.me/api/f/frm_2c9a
          </code>
          <Check className="ml-auto size-3 shrink-0 text-success" aria-hidden="true" />
        </div>
      </div>
    ),
  },
  {
    number: "02",
    title: "Manage",
    caption: "One inbox",
    body: "A visitor submits. Formivo validates the payload, applies rate limits, checks the plan and stores the lead with a clear status, ready to search and follow up.",
    visual: (
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between rounded-lg border border-success/25 bg-success/5 px-3 py-1.5">
          <span className="font-mono text-[9.5px] text-success">201 Created</span>
          <span className="font-mono text-[9.5px] text-foreground-muted">148 ms</span>
        </div>
        <div className="flex items-center gap-2.5 rounded-lg border border-border bg-surface px-2.5 py-2">
          <span
            aria-hidden="true"
            className="flex size-6 shrink-0 items-center justify-center rounded-full bg-surface-muted text-[9px] font-semibold text-foreground-secondary"
          >
            JA
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[10.5px] font-medium text-foreground">
              Jordan Alvarez
            </span>
            <span className="block truncate text-[9.5px] text-foreground-muted">
              Need a quote for a 6-page site.
            </span>
          </span>
          <Badge tone="accent">New</Badge>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[
            ["Contacted", "warning"],
            ["Qualified", "accent"],
            ["Converted", "success"],
          ].map(([label, tone]) => (
            <Badge key={label} tone={tone as "warning" | "accent" | "success"}>
              {label}
            </Badge>
          ))}
        </div>
      </div>
    ),
  },
  {
    number: "03",
    title: "Share",
    caption: "Client view",
    body: "Invite a client to one form. They get a read-only view of their own enquiries, never your workspace or another client's data.",
    visual: (
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center gap-2 rounded-lg border border-border bg-surface px-2.5 py-1.5">
          <Mail className="size-3.5 shrink-0 text-foreground-muted" aria-hidden="true" />
          <span className="min-w-0 flex-1 truncate font-mono text-[9.5px] text-foreground-secondary">
            client@brightloom.co
          </span>
          <span className="inline-flex items-center gap-1 rounded-md bg-accent px-2 py-1 text-[9px] font-medium text-accent-foreground">
            <UserPlus className="size-2.5" aria-hidden="true" />
            Invite
          </span>
        </div>
        <div className="flex items-center gap-2.5 rounded-lg border border-border bg-surface px-2.5 py-2">
          <span
            aria-hidden="true"
            className="flex size-6 shrink-0 items-center justify-center rounded-full bg-surface-muted text-[9px] font-semibold text-foreground-secondary"
          >
            SM
          </span>
          <span className="min-w-0 flex-1 truncate text-[10.5px] font-medium text-foreground">
            Sarah Mitchell
          </span>
          <Badge tone="neutral">
            <Lock className="size-2.5" aria-hidden="true" />
            Read only
          </Badge>
        </div>
        <p className="flex items-center gap-1.5 text-[9.5px] text-foreground-muted">
          <Check className="size-3 shrink-0 text-accent" aria-hidden="true" />
          Scoped to one form · revocable anytime
        </p>
      </div>
    ),
  },
];

export function HowItWorks() {
  return (
    <section
      id="how-it-works"
      className="marketing-wash relative scroll-mt-20 overflow-hidden border-b border-border"
    >
      <div
        aria-hidden="true"
        className="marketing-grid pointer-events-none absolute inset-0 opacity-60"
      />
      <Container className="relative flex flex-col gap-12 py-20 sm:py-24">
        <Reveal>
          <SectionHeading
            eyebrow="How it works"
            title="From website form to organized lead, in three steps."
            description="No new form builder and no backend to maintain. The endpoint is public by design; reading submissions always requires sign-in or a scoped client invitation."
            actions={
              <Link
                href="/docs/quickstart"
                className="inline-flex items-center gap-1 text-sm font-medium text-accent transition-colors hover:text-accent-hover"
              >
                Read the quickstart
                <ArrowUpRight className="size-3.5" aria-hidden="true" />
              </Link>
            }
          />
        </Reveal>

        <ol className="flex flex-col gap-4">
          {steps.map((step, index) => (
            <li key={step.number}>
              <Reveal delay={index * 70}>
                <div
                  className={cn(
                    "group grid items-center gap-7 rounded-2xl border border-border bg-surface p-5 transition-[border-color,box-shadow] duration-300 hover:border-border-strong hover:shadow-[0_28px_60px_-44px_rgb(11_31_42/0.4)] sm:p-7 lg:grid-cols-[0.95fr_1fr] lg:gap-12 lg:p-8",
                    index % 2 === 1 && "lg:[&>*:first-child]:order-2",
                  )}
                >
                  <div className="flex min-w-0 flex-col items-start gap-3">
                    <span className="flex items-center gap-3">
                      <span className="flex size-9 items-center justify-center rounded-full border border-accent/25 bg-accent-subtle font-mono text-[11px] font-semibold text-accent">
                        {step.number}
                      </span>
                      <h3 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
                        {step.title}
                      </h3>
                    </span>
                    <p className="max-w-md text-[13.5px] leading-7 text-foreground-secondary">
                      {step.body}
                    </p>
                  </div>

                  <div className="relative min-w-0 pt-2.5">
                    <span className="absolute top-0 right-4 z-10 rounded-full border border-border bg-surface px-2.5 py-0.5 font-mono text-[9px] tracking-[0.08em] text-foreground-muted uppercase shadow-[0_1px_2px_rgb(11_31_42/0.06)]">
                      {step.caption}
                    </span>
                    <div
                      aria-hidden="true"
                      className="dot-grid pointer-events-none absolute inset-x-0 top-4 bottom-0 opacity-70"
                    />
                    <div className="relative rounded-xl border border-border bg-surface-muted/40 p-3.5 transition-transform duration-300 group-hover:-translate-y-0.5 sm:p-4">
                      {step.visual}
                    </div>
                  </div>
                </div>
              </Reveal>
            </li>
          ))}
        </ol>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-border pt-6 text-[12.5px] text-foreground-secondary">
          <span className="flex items-center gap-1.5">
            <Check className="size-3.5 text-accent" aria-hidden="true" />
            No API key to embed
          </span>
          <span className="flex items-center gap-1.5">
            <Check className="size-3.5 text-accent" aria-hidden="true" />
            No server to deploy
          </span>
          <span className="flex items-center gap-1.5">
            <Check className="size-3.5 text-accent" aria-hidden="true" />
            Reads always require authorization
          </span>
          <Link
            href="/features"
            className="inline-flex items-center gap-1 font-medium text-accent hover:underline sm:ml-auto"
          >
            See every capability
            <ArrowRight className="size-3.5" aria-hidden="true" />
          </Link>
        </div>
      </Container>
    </section>
  );
}
