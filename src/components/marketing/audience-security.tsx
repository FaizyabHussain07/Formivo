import {
  ArrowRight,
  ArrowUpRight,
  Briefcase,
  Building2,
  Check,
  Code2,
  Database,
  KeyRound,
  Lock,
  Rocket,
  ShieldCheck,
} from "lucide-react";
import Link from "next/link";

import { Reveal } from "@/components/marketing/reveal";
import { SectionHeading } from "@/components/marketing/section-heading";
import { Container } from "@/components/ui/container";

const audiences = [
  {
    name: "Freelance developers",
    icon: Rocket,
    body: "A reliable backend for every client site, without maintaining your own submission stack.",
    href: "/solutions/freelancers",
  },
  {
    name: "Web developers",
    icon: Code2,
    body: "One endpoint contract across every framework you use, with a searchable history.",
    href: "/solutions/web-developers",
  },
  {
    name: "Independent builders",
    icon: Briefcase,
    body: "Collect and organize enquiries without standing up a database and an admin panel.",
    href: "/solutions/client-projects",
  },
  {
    name: "Web agencies",
    icon: Building2,
    body: "Many client websites, separated submissions and per-form access that does not leak.",
    href: "/solutions/web-agencies",
  },
];

const controls = [
  {
    icon: KeyRound,
    title: "Write-only public endpoint",
    body: "A GET returns 405. Stored submissions are never readable through the public URL.",
  },
  {
    icon: Lock,
    title: "Authorization on every read",
    body: "Ownership comes from the signed-in session, never from an id in a query string.",
  },
  {
    icon: Database,
    title: "Row Level Security",
    body: "Postgres policies scope forms to their workspace and submissions to permitted callers.",
  },
  {
    icon: ShieldCheck,
    title: "Client access isolation",
    body: "One form per invitation, read-only, revocable, and covered by the authorization tests.",
  },
];

export function AudienceSecurity() {
  return (
    <section id="who-it-is-for" className="scroll-mt-20 border-b border-border bg-surface-muted/40">
      <Container className="flex flex-col gap-10 py-20 sm:py-24">
        <Reveal>
          <SectionHeading
            eyebrow="Who it is for"
            title="For the people behind client websites. Secured like infrastructure."
            description="Formivo handles the submission-to-client handoff for freelancers, developers and agencies. These are the controls that exist in the product today, not roadmap promises."
            actions={
              <Link
                href="/security"
                className="inline-flex items-center gap-1 text-sm font-medium text-accent transition-colors hover:text-accent-hover"
              >
                Read the security model
                <ArrowUpRight className="size-3.5" aria-hidden="true" />
              </Link>
            }
          />
        </Reveal>

        <div className="grid gap-8 lg:grid-cols-2 lg:gap-12">
          <Reveal>
            <ul className="grid gap-px border border-border bg-border sm:grid-cols-2">
              {audiences.map((audience) => {
                const Icon = audience.icon;
                return (
                  <li key={audience.name}>
                    <Link
                      href={audience.href}
                      className="group flex h-full flex-col gap-2.5 bg-surface p-5 transition-colors hover:bg-surface-muted"
                    >
                      <span className="flex items-center justify-between gap-2">
                        <span className="flex size-8 items-center justify-center rounded-lg border border-border bg-surface-muted text-accent">
                          <Icon className="size-3.5" aria-hidden="true" />
                        </span>
                        <ArrowRight
                          className="size-3.5 shrink-0 text-foreground-muted transition-transform group-hover:translate-x-0.5 group-hover:text-accent"
                          aria-hidden="true"
                        />
                      </span>
                      <span className="text-[14px] font-semibold tracking-tight text-foreground transition-colors group-hover:text-accent">
                        {audience.name}
                      </span>
                      <span className="text-[12px] leading-5 text-foreground-secondary">
                        {audience.body}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </Reveal>

          <Reveal delay={80}>
            <ul className="flex h-full flex-col divide-y divide-border border border-border bg-surface">
              {controls.map((control) => {
                const Icon = control.icon;
                return (
                  <li key={control.title} className="flex gap-3 p-4">
                    <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-muted text-accent">
                      <Icon className="size-3.5" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="flex items-center gap-1.5 text-[13px] font-semibold text-foreground">
                        {control.title}
                        <Check className="size-3 text-success" aria-hidden="true" />
                      </p>
                      <p className="mt-0.5 text-[11.5px] leading-5 text-foreground-secondary">
                        {control.body}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </Reveal>
        </div>
      </Container>
    </section>
  );
}
