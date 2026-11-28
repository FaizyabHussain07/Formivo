import { ArrowRight, ArrowUpRight } from "lucide-react";
import Link from "next/link";

import { Reveal } from "@/components/marketing/reveal";
import { Container } from "@/components/ui/container";

const audiences = [
  {
    name: "Freelance developers",
    href: "/solutions/freelancers",
    body: "A reliable backend for every client site you take on, without maintaining your own submission stack.",
    detail: "Free plan covers one form and one client view.",
  },
  {
    name: "Web developers",
    href: "/solutions/web-developers",
    body: "One endpoint contract across every framework you use, with complete payloads and a searchable history.",
    detail: "Fourteen integration guides, one POST URL.",
  },
  {
    name: "Web agencies",
    href: "/solutions/web-agencies",
    body: "Many client websites, separated submissions and per-form access that never leaks between accounts.",
    detail: "Up to 100 active forms on the Agency plan.",
  },
  {
    name: "Client projects",
    href: "/solutions/client-projects",
    body: "Hand the client a read-only view of their own form, and stop forwarding leads over email.",
    detail: "One invitation per form, revocable at any time.",
  },
];

export function UseCasesSection() {
  return (
    <section id="use-cases" className="scroll-mt-20 border-b border-border bg-surface">
      <Container className="grid gap-10 py-20 sm:py-24 lg:grid-cols-[0.7fr_1.3fr] lg:gap-16">
        <Reveal>
          <div className="flex flex-col items-start lg:sticky lg:top-24 lg:self-start">
            <span className="eyebrow">Who it is for</span>
            <h2 className="mt-5 max-w-sm text-3xl leading-[1.12] font-semibold tracking-[-0.025em] text-balance text-foreground sm:text-4xl">
              Built for the people behind client websites.
            </h2>
            <p className="mt-4 max-w-sm text-[14px] leading-7 text-foreground-secondary">
              Formivo is infrastructure for the work after the form: collecting submissions, keeping
              leads organized and giving each client the right view. It is not a CRM or an
              enterprise sales platform.
            </p>
            <Link
              href="/solutions"
              className="mt-6 inline-flex items-center gap-1 text-sm font-medium text-accent transition-colors hover:text-accent-hover"
            >
              All solutions
              <ArrowUpRight className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
        </Reveal>

        <ul className="divide-y divide-border border-y border-border">
          {audiences.map((audience, index) => (
            <li key={audience.name}>
              <Reveal delay={index * 50}>
                <Link
                  href={audience.href}
                  className="group grid gap-3 py-7 sm:grid-cols-[2rem_1fr_auto] sm:items-start sm:gap-6"
                >
                  <span className="font-mono text-[10px] text-foreground-muted">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <div>
                    <h3 className="text-[17px] font-semibold tracking-[-0.015em] text-foreground transition-colors group-hover:text-accent">
                      {audience.name}
                    </h3>
                    <p className="mt-2 max-w-xl text-[13px] leading-6 text-foreground-secondary">
                      {audience.body}
                    </p>
                    <p className="mt-3 font-mono text-[10px] text-foreground-muted">
                      {audience.detail}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[12.5px] font-medium text-foreground-muted transition-colors group-hover:text-accent">
                    Explore
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  </span>
                </Link>
              </Reveal>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
