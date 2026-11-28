import { ArrowRight } from "lucide-react";
import Link from "next/link";

import { Reveal } from "@/components/marketing/reveal";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";

/** Closing section. Two CTAs, no newsletter: there is no mailing list backend. */
export function FinalCta() {
  return (
    <section
      aria-labelledby="final-cta-heading"
      className="stage-dark relative overflow-hidden border-b border-white/10"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgb(255_255_255/0.04)_1px,transparent_1px),linear-gradient(to_bottom,rgb(255_255_255/0.04)_1px,transparent_1px)] [mask-image:radial-gradient(ellipse_65%_65%_at_50%_40%,black,transparent_78%)] [background-size:56px_56px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 h-[30rem] w-[52rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand-mint/[0.09] blur-3xl"
      />

      <Container className="relative py-20 sm:py-28">
        <Reveal>
          <div className="mx-auto flex max-w-3xl flex-col items-center text-center">
            <span className="eyebrow-light justify-center">Get started</span>
            <h2
              id="final-cta-heading"
              className="mt-5 text-[clamp(2rem,4.6vw,3.4rem)] leading-[1.04] font-semibold tracking-[-0.04em] text-balance text-white"
            >
              Stop managing form submissions by hand.
            </h2>
            <p className="mt-5 max-w-xl text-[14.5px] leading-7 text-white/60">
              Bring your website forms, submissions and client access into one organized workspace.
              Free to start, no card required.
            </p>

            <div className="mt-8 flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center">
              <ButtonLink href="/signup" size="lg">
                Start free
                <ArrowRight aria-hidden="true" />
              </ButtonLink>
              <Link
                href="/pricing"
                className="inline-flex h-11 items-center justify-center rounded-lg border border-white/20 bg-white/[0.04] px-5 text-sm font-medium text-white transition-colors hover:border-white/35 hover:bg-white/[0.08]"
              >
                Explore pricing
              </Link>
            </div>

            <p className="mt-6 font-mono text-[10px] tracking-[0.14em] text-white/40 uppercase">
              No card required · Free to start · Cancel anytime
            </p>
          </div>
        </Reveal>
      </Container>
    </section>
  );
}
