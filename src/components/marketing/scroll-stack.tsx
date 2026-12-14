import { ArrowRight, Check, Code2, Inbox, Lock, Mail, Search, UserPlus, Users } from "lucide-react";
import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import { Container } from "@/components/ui/container";

/**
 * Scroll-driven storytelling: three sticky cards stack on top of each other as the
 * section passes the viewport.
 *
 * The effect is CSS-only (position: sticky plus a per-card offset), so it costs no
 * scroll listeners and no layout reads. Below `lg` the cards render as a normal
 * vertical list, and a reader who asks for reduced motion simply gets the static
 * stack without movement.
 */
const steps = [
  {
    number: "01",
    title: "Connect",
    eyebrow: "One attribute",
    body: "Create a form, copy its public endpoint, and set it as the action of the form you already built. No SDK, no key in the browser, no rebuild.",
    points: [
      "Works with HTML, React, Next.js, JavaScript and PHP.",
      "Accepts JSON, form-encoded and multipart bodies.",
      "A hidden _redirect field sends visitors to your thank-you page.",
    ],
    href: "/docs/quickstart",
    linkLabel: "Read the quickstart",
    visual: <ConnectVisual />,
  },
  {
    number: "02",
    title: "Manage",
    eyebrow: "One workspace",
    body: "Submissions land as complete records with the full payload, the source form and a timestamp. Search, filter and move each lead through a clear status.",
    points: [
      "Lead statuses: New, Contacted, Qualified, Converted.",
      "Search across contact fields and filter by form or status.",
      "CSV export on Lite, Pro and Agency, enforced on the server.",
    ],
    href: "/docs/submissions",
    linkLabel: "See how submissions work",
    visual: <ManageVisual />,
  },
  {
    number: "03",
    title: "Share",
    eyebrow: "One scoped view",
    body: "Invite a client to one form. They get a read-only account for their own leads and nothing else: no settings, no billing, no other forms.",
    points: [
      "Read-only invitations scoped to a single form.",
      "Revoking access closes the view on the next request.",
      "You keep the workspace, the data and the control.",
    ],
    href: "/client-portal",
    linkLabel: "Explore client access",
    visual: <ShareVisual />,
  },
] as const;

export function ScrollStack() {
  return (
    <section id="product" className="relative scroll-mt-20 border-b border-border bg-background">
      <Container className="py-20 sm:py-24">
        <div className="flex flex-col gap-4">
          <span className="eyebrow">How it works</span>
          <div className="grid gap-4 lg:grid-cols-[1fr_auto] lg:items-end">
            <h2 className="max-w-2xl text-3xl leading-[1.12] font-semibold tracking-[-0.022em] text-balance text-foreground sm:text-4xl lg:text-[2.65rem]">
              From website form to client-ready lead, in three steps.
            </h2>
            <Link
              href="/how-it-works"
              className="inline-flex items-center gap-1 text-sm font-medium text-accent transition-colors hover:text-accent-hover"
            >
              Full walkthrough
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
          <p className="max-w-2xl text-[15px] leading-7 text-foreground-secondary">
            Connect the form, manage the leads, share one scoped view. No new form builder and no
            backend to maintain.
          </p>
        </div>

        <ol className="mt-12 flex flex-col gap-6 lg:gap-0">
          {steps.map((step, index) => (
            <li
              key={step.number}
              className="lg:sticky"
              style={{ top: `${5.5 + index * 1.75}rem`, zIndex: index + 1 }}
            >
              <article className="preview-frame rounded-2xl">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-3 sm:px-7">
                  <p className="flex items-center gap-3">
                    <span className="flex size-6 items-center justify-center rounded-md border border-accent/25 bg-accent-subtle font-mono text-[10px] font-semibold text-accent">
                      {step.number}
                    </span>
                    <span className="text-[13px] font-semibold tracking-tight text-foreground">
                      {step.title}
                    </span>
                    <span className="hidden font-mono text-[9.5px] tracking-[0.12em] text-foreground-muted uppercase sm:inline">
                      {step.eyebrow}
                    </span>
                  </p>
                  <span className="font-mono text-[9.5px] text-foreground-muted">
                    Step {index + 1} of 3
                  </span>
                </div>

                <div className="grid gap-7 p-5 sm:p-7 lg:grid-cols-[0.95fr_1.05fr] lg:items-center lg:gap-12">
                  <div className="min-w-0">
                    <h3 className="text-xl font-semibold tracking-[-0.02em] text-balance text-foreground sm:text-2xl">
                      {step.title === "Connect"
                        ? "Point your form at Formivo."
                        : step.title === "Manage"
                          ? "Every submission in one organized inbox."
                          : "Give the client their own read-only view."}
                    </h3>
                    <p className="mt-3 max-w-md text-[13.5px] leading-7 text-foreground-secondary">
                      {step.body}
                    </p>
                    <ul className="mt-5 flex flex-col gap-2.5">
                      {step.points.map((point) => (
                        <li
                          key={point}
                          className="flex gap-2.5 text-[12.5px] leading-5 text-foreground-secondary"
                        >
                          <Check
                            className="mt-0.5 size-3.5 shrink-0 text-accent"
                            aria-hidden="true"
                          />
                          {point}
                        </li>
                      ))}
                    </ul>
                    <Link
                      href={step.href}
                      className="mt-6 inline-flex items-center gap-1 text-[13px] font-medium text-accent transition-colors hover:text-accent-hover"
                    >
                      {step.linkLabel}
                      <ArrowRight className="size-3.5" aria-hidden="true" />
                    </Link>
                  </div>

                  <div aria-hidden="true" className="min-w-0">
                    {step.visual}
                  </div>
                </div>
              </article>
            </li>
          ))}
        </ol>
      </Container>
    </section>
  );
}

function FlowArrow({ label }: { label: string }) {
  return (
    <span className="flex min-w-0 flex-1 items-center gap-1.5">
      <svg viewBox="0 0 60 8" preserveAspectRatio="none" className="h-2 w-full text-border-strong">
        <line
          x1="0"
          y1="4"
          x2="54"
          y2="4"
          stroke="currentColor"
          strokeWidth="1"
          strokeDasharray="3 3"
        />
        <path d="M52 1l5 3-5 3" fill="none" stroke="currentColor" strokeWidth="1" />
      </svg>
      <span className="shrink-0 font-mono text-[8px] text-foreground-muted">{label}</span>
    </span>
  );
}

function ConnectVisual() {
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2.5">
        <span className="shrink-0 rounded border border-border bg-surface-muted px-2 py-1 font-mono text-[9px] text-foreground-secondary">
          your form
        </span>
        <FlowArrow label="POST" />
        <span className="flex shrink-0 items-center gap-1 rounded border border-accent/30 bg-accent-subtle px-2 py-1 font-mono text-[9px] font-medium text-accent">
          <Code2 className="size-2.5" />
          Formivo
        </span>
        <Check className="ml-auto size-3.5 shrink-0 text-success" aria-hidden="true" />
      </div>

      <div className="overflow-hidden rounded-xl border border-white/10 bg-[#0a1f26]">
        <div className="flex items-center justify-between border-b border-white/10 px-3.5 py-2">
          <span className="font-mono text-[10px] text-slate-400">contact.html</span>
          <span className="inline-flex items-center gap-1.5 font-mono text-[9px] text-brand-mint">
            <span className="live-dot" />
            Connected
          </span>
        </div>
        <pre className="overflow-x-auto p-4 font-mono text-[10.5px] leading-6 text-slate-300">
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
      </div>

      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2">
        <span className="rounded border border-accent/25 bg-accent-subtle px-1.5 py-0.5 font-mono text-[8.5px] font-semibold text-accent">
          POST
        </span>
        <code className="min-w-0 flex-1 truncate font-mono text-[9.5px] text-foreground-secondary">
          formivo.faizyab.me/api/f/frm_2c9a
        </code>
        <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[9px] text-success">
          <Check className="size-3" />
          201
        </span>
      </div>

      <div className="flex items-center justify-between gap-2 rounded-lg border border-success/25 bg-success/5 px-3 py-2">
        <span className="inline-flex items-center gap-1.5 text-[10px] text-success">
          <Code2 className="size-3" />
          No SDK · no API key in the browser
        </span>
        <span className="font-mono text-[9px] text-foreground-muted">148 ms</span>
      </div>
    </div>
  );
}

function ManageVisual() {
  return (
    <div className="flex min-w-0 flex-col gap-2.5 rounded-xl border border-border bg-surface p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[8.5px] tracking-[0.1em] text-foreground-muted uppercase">
          Submissions this week
        </span>
        <span className="font-mono text-[8.5px] text-success">+24%</span>
      </div>
      <svg
        viewBox="0 0 100 24"
        preserveAspectRatio="none"
        className="h-8 w-full text-accent"
        aria-hidden="true"
      >
        <polyline
          points="0,20 14,17 28,18 42,12 56,14 70,7 84,9 100,3"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <div className="flex items-center gap-1.5">
        <span className="inline-flex h-6 items-center gap-1 rounded-md border border-border bg-background px-2 text-[9px] text-foreground-muted">
          <Search className="size-2.5" />
          Search leads
        </span>
        {["All forms", "New", "Converted"].map((filter, index) => (
          <span
            key={filter}
            className={
              index === 0
                ? "inline-flex h-6 items-center rounded-md bg-accent px-2 text-[9px] font-medium text-accent-foreground"
                : "inline-flex h-6 items-center rounded-md border border-border px-2 text-[9px] text-foreground-muted"
            }
          >
            {filter}
          </span>
        ))}
      </div>

      <ul className="divide-y divide-border">
        {[
          ["Jordan Alvarez", "Need a quote for a 6-page site.", "New", "accent"],
          ["Priya Raman", "Can we book a call this week?", "Contacted", "warning"],
          ["Tomas Lind", "Budget approved, sending the brief.", "Qualified", "accent"],
          ["Maya Chen", "Signed the proposal. Invoiced.", "Converted", "success"],
        ].map(([name, preview, status, tone]) => (
          <li key={name} className="flex items-center gap-2 py-2">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-surface-muted text-[9px] font-semibold text-foreground-secondary">
              {name?.charAt(0)}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[10.5px] font-medium text-foreground">
                {name}
              </span>
              <span className="block truncate text-[9px] text-foreground-muted">{preview}</span>
            </span>
            <Badge tone={tone as "accent" | "warning" | "success"}>{status}</Badge>
          </li>
        ))}
      </ul>

      <div className="flex items-center justify-between gap-2 border-t border-border pt-2">
        <span className="inline-flex items-center gap-1.5 text-[9.5px] text-foreground-muted">
          <Inbox className="size-3" />
          148 submissions · 6 forms
        </span>
        <span className="inline-flex items-center gap-1 text-[9.5px] text-foreground-secondary">
          Export CSV
          <ArrowRight className="size-2.5" />
        </span>
      </div>
    </div>
  );
}

function ShareVisual() {
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2.5">
        <span className="flex size-6 shrink-0 items-center justify-center rounded-md border border-accent/30 bg-accent-subtle text-accent">
          <Lock className="size-3" />
        </span>
        <span className="min-w-0 font-mono text-[9px] leading-4 text-foreground-secondary">
          Workspace stays private
          <span className="block text-[8.5px] text-foreground-muted">
            Client sees one form only
          </span>
        </span>
        <span className="ml-auto shrink-0 rounded-full border border-border px-2 py-0.5 font-mono text-[8px] text-foreground-muted">
          scoped
        </span>
      </div>

      <div className="flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2">
        <Mail className="size-3.5 shrink-0 text-foreground-muted" />
        <span className="min-w-0 flex-1 truncate font-mono text-[10px] text-foreground-secondary">
          client@brightloom.co
        </span>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-accent px-2 py-1 text-[9px] font-medium text-accent-foreground">
          <UserPlus className="size-2.5" />
          Invite
        </span>
      </div>

      <div className="overflow-hidden rounded-xl border border-border bg-surface">
        <div className="flex items-center justify-between gap-2 border-b border-border bg-surface-muted/50 px-3 py-2">
          <span className="flex items-center gap-1.5 text-[10px] font-semibold text-foreground">
            <Users className="size-3 text-foreground-muted" />
            Brightloom · client view
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5 text-[8.5px] text-foreground-muted">
            <Lock className="size-2.5" />
            Read only
          </span>
        </div>
        <ul className="divide-y divide-border">
          {[
            ["Sarah Mitchell", "Quote request", "New"],
            ["Daniel Osei", "Quote request", "Contacted"],
          ].map(([name, form, status]) => (
            <li key={name} className="flex items-center gap-2 px-3 py-2">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-surface-muted text-[9px] font-semibold text-foreground-secondary">
                {name?.charAt(0)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[10.5px] font-medium text-foreground">
                  {name}
                </span>
                <span className="block truncate text-[9px] text-foreground-muted">{form}</span>
              </span>
              <Badge tone={status === "New" ? "accent" : "warning"}>{status}</Badge>
            </li>
          ))}
        </ul>
        <p className="border-t border-border px-3 py-2 font-mono text-[8.5px] text-foreground-muted">
          1 form shared · revocable · workspace hidden
        </p>
      </div>

      <p className="flex items-center gap-1.5 text-[10px] text-foreground-muted">
        <Check className="size-3 shrink-0 text-accent" />
        Clients cannot edit leads, see billing or open another form.
      </p>
    </div>
  );
}
