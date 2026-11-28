import { ArrowRight, Check, Lock, Minus } from "lucide-react";
import Link from "next/link";

import { Reveal } from "@/components/marketing/reveal";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";

const portalPoints = [
  "A client reads only the form you invited them to",
  "Read-only: no edits, no settings, no billing",
  "Revoking access ends it on the next request",
  "You keep the workspace, the leads and the control",
];

const permissions = [
  { label: "View the shared form", allowed: true },
  { label: "Read and search its submissions", allowed: true },
  { label: "Change a lead status", allowed: false },
  { label: "Edit form settings", allowed: false },
  { label: "Open another form", allowed: false },
  { label: "See billing or workspace members", allowed: false },
  { label: "Invite another viewer", allowed: false },
];

export function ClientAccessSection() {
  return (
    <section id="client-portal" className="stage-dark scroll-mt-20 border-b border-white/10">
      <Container className="grid gap-12 py-20 sm:py-24 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-16">
        <Reveal className="min-w-0">
          <div className="flex min-w-0 flex-col items-start">
            <span className="eyebrow-light">Client access</span>
            <h2 className="mt-5 max-w-lg text-3xl leading-[1.1] font-semibold tracking-[-0.028em] text-balance text-white sm:text-4xl lg:text-[2.6rem]">
              Your clients see their leads. You stay in control.
            </h2>
            <p className="mt-5 max-w-lg text-[14.5px] leading-7 text-white/60">
              Invite a client to one form. They get a read-only account scoped to that form, so you
              stop forwarding enquiries and they stop asking which email had the last one.
            </p>

            <ul className="mt-7 flex flex-col gap-2.5">
              {portalPoints.map((point) => (
                <li key={point} className="flex items-start gap-2.5 text-[13px] text-white/75">
                  <Check className="mt-0.5 size-4 shrink-0 text-brand-mint" aria-hidden="true" />
                  {point}
                </li>
              ))}
            </ul>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <ButtonLink href="/client-portal">
                See the client view
                <ArrowRight aria-hidden="true" />
              </ButtonLink>
              <Link
                href="/security"
                className="text-[13px] text-white/55 underline-offset-4 transition-colors hover:text-white hover:underline"
              >
                How isolation is enforced
              </Link>
            </div>

            <p className="mt-6 max-w-md text-[11px] leading-5 text-white/35">
              The portal runs on your Formivo link today. White-label domains are not available.
            </p>
          </div>
        </Reveal>

        <Reveal delay={100} className="min-w-0">
          <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
              <p className="text-[13px] font-semibold text-white">Client permissions</p>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 px-2.5 py-0.5 text-[9.5px] font-medium text-white/50">
                <Lock className="size-2.5" aria-hidden="true" />
                Read only
              </span>
            </div>

            <ul className="divide-y divide-white/10">
              {permissions.map((permission) => (
                <li
                  key={permission.label}
                  className="flex items-center justify-between gap-4 px-5 py-3"
                >
                  <span className="text-[11.5px] leading-5 text-white/75">{permission.label}</span>
                  <span
                    className={
                      permission.allowed
                        ? "inline-flex shrink-0 items-center gap-1.5 text-[10px] font-medium text-brand-mint"
                        : "inline-flex shrink-0 items-center gap-1.5 text-[10px] font-medium text-white/35"
                    }
                  >
                    {permission.allowed ? (
                      <Check className="size-3" aria-hidden="true" />
                    ) : (
                      <Minus className="size-3" aria-hidden="true" />
                    )}
                    {permission.allowed ? "Allowed" : "Blocked"}
                  </span>
                </li>
              ))}
            </ul>

            <p className="border-t border-white/10 px-5 py-3 text-[10px] leading-4 text-white/40">
              Permissions are checked on every request. Revoking one closes access immediately.
            </p>
          </div>
        </Reveal>
      </Container>
    </section>
  );
}
