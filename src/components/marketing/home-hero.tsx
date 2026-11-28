import { ArrowRight, Check, Inbox, Link2, Play, Users } from "lucide-react";
import { Fragment } from "react";

import { DemoVideo } from "@/components/marketing/demo-video";
import { ButtonLink } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { heroUsage, launchParticipants } from "@/config/marketing";

const trustPoints = ["No API keys", "No server to deploy", "Free plan, no card"];

const workflow = [
  {
    number: "01",
    title: "Connect forms",
    body: "Point an existing HTML form at one endpoint. No backend to build.",
    icon: Link2,
  },
  {
    number: "02",
    title: "Manage leads",
    body: "Every submission lands in one inbox you can search and update.",
    icon: Inbox,
  },
  {
    number: "03",
    title: "Share with clients",
    body: "Give each client a secure, read-only view of their own leads.",
    icon: Users,
  },
] as const;

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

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
      <Container className="relative pt-12 pb-14 sm:pt-16 sm:pb-20 lg:pt-20">
        <div className="animate-rise flex flex-col items-center gap-6 text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-accent/25 bg-accent-subtle/60 px-3.5 py-1.5 text-[12px] font-medium text-accent-hover backdrop-blur-sm">
            <span className="live-dot" aria-hidden="true" />
            Form backend for developers and agencies
          </span>

          <h1
            id="hero-heading"
            className="max-w-5xl text-[clamp(2.35rem,6.6vw,4.8rem)] leading-[1.02] font-semibold tracking-[-0.045em] text-balance text-foreground"
          >
            One form backend
            <br className="hidden sm:block" />{" "}
            <span className="text-accent">for every client site.</span>
          </h1>

          <p className="max-w-2xl text-[15px] leading-7 text-pretty text-foreground-secondary sm:text-[17px] sm:leading-8">
            Connect existing forms without building a server, manage every submission in one
            workspace, and give clients secure, read-only access to their own leads.
          </p>

          <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center">
            <ButtonLink href="/signup" size="lg">
              Get Started
              <ArrowRight aria-hidden="true" />
            </ButtonLink>
            <ButtonLink href="#demo" size="lg" variant="secondary">
              <Play className="fill-current" aria-hidden="true" />
              Watch Demo
            </ButtonLink>
          </div>
        </div>

        <div className="animate-rise relative mx-auto mt-10 w-full max-w-5xl sm:mt-12">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -inset-x-4 top-8 bottom-0 rounded-[2rem] bg-accent/[0.07] blur-2xl"
          />
          <div className="relative">
            <DemoVideo />
          </div>
        </div>

        <ol className="animate-rise mx-auto mt-10 grid w-full max-w-5xl gap-3 sm:mt-12 sm:grid-cols-[1fr_auto_1fr_auto_1fr] sm:items-stretch">
          {workflow.map((step, index) => (
            <Fragment key={step.title}>
              <li className="group relative flex h-full flex-col gap-2 rounded-xl border border-border bg-surface/80 p-4 text-left backdrop-blur-sm transition-[transform,border-color,box-shadow] duration-300 hover:-translate-y-0.5 hover:border-accent/40 hover:shadow-[0_16px_36px_-24px_rgb(11_31_42/0.35)]">
                <div className="flex items-center justify-between gap-3">
                  <span className="flex size-9 items-center justify-center rounded-lg border border-accent/20 bg-accent-subtle text-accent">
                    <step.icon className="size-4" aria-hidden="true" />
                  </span>
                  <span className="font-mono text-[10px] tracking-[0.14em] text-foreground-muted">
                    {step.number}
                  </span>
                </div>
                <p className="text-[13.5px] font-semibold tracking-tight text-foreground">
                  {step.title}
                </p>
                <p className="text-[12px] leading-5 text-foreground-secondary">{step.body}</p>
              </li>
              {index < workflow.length - 1 ? (
                <li
                  aria-hidden="true"
                  className="hidden items-center justify-center px-1.5 sm:flex"
                >
                  <ArrowRight className="size-4 text-border-strong" />
                </li>
              ) : null}
            </Fragment>
          ))}
        </ol>

        <div className="animate-rise mt-10 flex flex-col items-center gap-4">
          <div className="flex flex-col items-center gap-2.5 sm:flex-row sm:gap-3">
            <ul className="flex -space-x-2.5" aria-label="Participants in the launch discussion">
              {launchParticipants.map((name, index) => (
                <li
                  key={name}
                  title={name}
                  className="flex size-8 items-center justify-center rounded-full border-2 border-background bg-surface-muted font-mono text-[10px] font-semibold text-foreground-secondary"
                  style={{ zIndex: launchParticipants.length - index }}
                >
                  {initials(name)}
                  <span className="sr-only">{name}</span>
                </li>
              ))}
            </ul>
            <p className="text-[12.5px] text-foreground-secondary">
              {heroUsage
                ? `Used by ${heroUsage.count.toLocaleString("en-US")} ${heroUsage.label}`
                : "Developers from the Formivo launch discussion"}
            </p>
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
      </Container>
    </section>
  );
}
