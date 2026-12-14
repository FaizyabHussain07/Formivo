import { ArrowRight, Check, Eye } from "lucide-react";
import Link from "next/link";

import { DashboardShowcase } from "@/components/marketing/dashboard-showcase";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { heroUsage } from "@/config/marketing";

const trustPoints = ["No API keys", "No server to deploy", "Free plan, no card"];

export function HomeHero() {
  return (
    <section
      aria-labelledby="hero-heading"
      className="marketing-wash relative overflow-hidden border-b border-border"
    >
      <div
        aria-hidden="true"
        className="marketing-grid pointer-events-none absolute inset-0 opacity-70"
      />
      <Container className="relative pt-12 pb-12 sm:pt-16 sm:pb-16 lg:pt-20">
        <div className="animate-rise flex flex-col items-center gap-6 text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-accent/25 bg-accent-subtle/60 px-3.5 py-1.5 text-[12px] font-medium text-accent-hover backdrop-blur-sm">
            <span className="live-dot" aria-hidden="true" />
            Form backend for developers and agencies
          </span>

          <h1
            id="hero-heading"
            className="max-w-5xl text-[clamp(2.35rem,6.4vw,4.6rem)] leading-[1.02] font-semibold tracking-[-0.045em] text-balance text-foreground"
          >
            One form backend
            <br className="hidden sm:block" />{" "}
            <span className="text-accent">for every client site.</span>
          </h1>

          <p className="max-w-2xl text-[15px] leading-7 text-pretty text-foreground-secondary sm:text-[16.5px] sm:leading-8">
            Connect the forms you already built, manage every submission in one workspace, and give
            each client a secure, read-only view of their own leads.
          </p>

          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center">
            <ButtonLink
              href="/signup"
              size="lg"
              className="h-11 px-5 text-[13.5px] shadow-[0_16px_32px_-20px_rgb(15_118_110/0.8)]"
            >
              Start building free
              <ArrowRight aria-hidden="true" />
            </ButtonLink>
            <ButtonLink
              href="#product"
              size="lg"
              variant="secondary"
              className="h-11 px-5 text-[13.5px]"
            >
              <Eye aria-hidden="true" />
              See how it works
            </ButtonLink>
          </div>

          <ul className="flex flex-wrap justify-center gap-x-5 gap-y-2">
            {trustPoints.map((point) => (
              <li
                key={point}
                className="flex items-center gap-1.5 text-[12px] text-foreground-muted"
              >
                <Check className="size-3.5 text-accent" aria-hidden="true" />
                {point}
              </li>
            ))}
          </ul>
        </div>

        <div className="animate-rise relative mx-auto mt-10 w-full max-w-6xl sm:mt-14">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 -top-6 bottom-6 rounded-[2rem] bg-accent/[0.06] blur-2xl sm:-inset-x-6"
          />
          <div className="relative">
            <DashboardShowcase />
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11.5px] text-foreground-muted">
              A real dashboard preview with illustration data. No customer records are shown.
            </p>
            {heroUsage ? (
              <p className="text-[11.5px] text-foreground-muted">
                Used by {heroUsage.count.toLocaleString("en-US")} {heroUsage.label}
              </p>
            ) : (
              <Link
                href="/#product"
                className="text-[11.5px] font-medium text-accent hover:underline"
              >
                See how the workflow fits together
              </Link>
            )}
          </div>
        </div>
      </Container>
    </section>
  );
}
