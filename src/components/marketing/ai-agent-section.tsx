import { ArrowUpRight, Bot, Terminal } from "lucide-react";
import Link from "next/link";

import { BrandMark } from "@/components/marketing/brand-mark";
import { CopyCommand } from "@/components/marketing/copy-command";
import { Reveal } from "@/components/marketing/reveal";
import { Container } from "@/components/ui/container";
import { supportedAgents } from "@/config/marketing";

const steps = [
  {
    number: "01",
    title: "Install the skill",
    body: "One command adds the Formivo skill to your agent's workspace, with the endpoint contract included. Nothing else is required.",
  },
  {
    number: "02",
    title: "The agent reads the contract",
    body: "It loads the endpoint rules, reserved fields, auth model and client-access limits from the docs.",
  },
  {
    number: "03",
    title: "It wires your form",
    body: "Point it at an existing form and the agent updates the action, adds fields and handles responses.",
  },
];

export function AiAgentSection() {
  return (
    <section id="ai-agent" className="scroll-mt-20 border-b border-border">
      <Container className="flex flex-col gap-12 py-20 sm:py-24">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.05fr] lg:items-center lg:gap-16">
          <Reveal>
            <div className="flex flex-col items-start gap-5">
              <span className="inline-flex items-center gap-2 rounded-full border border-success/30 bg-success/10 px-3 py-1 text-[11px] font-medium text-success">
                <span className="live-dot" aria-hidden="true" />
                Live: npx skills add FormivoDev/skills
              </span>
              <h2 className="max-w-xl text-3xl leading-[1.12] font-semibold tracking-[-0.025em] text-balance text-foreground sm:text-4xl lg:text-[2.6rem]">
                Let your coding agent connect the form.
              </h2>
              <p className="max-w-lg text-[15px] leading-7 text-foreground-secondary">
                The Formivo skill gives an agent the exact endpoint contract, so it can wire a form
                without guessing. Written and tested for these four agents:
              </p>

              <ul className="grid w-full max-w-md grid-cols-2 gap-2">
                {supportedAgents.map((agent) => (
                  <li
                    key={agent.name}
                    className="flex items-center gap-2.5 rounded-lg border border-border bg-surface px-3 py-2.5"
                  >
                    {agent.icon ? (
                      <BrandMark icon={agent.icon} color={agent.color} className="size-4" />
                    ) : (
                      <Bot
                        className="size-4 shrink-0"
                        style={{ color: agent.color }}
                        aria-hidden="true"
                      />
                    )}
                    <span className="text-[12.5px] font-medium text-foreground-secondary">
                      {agent.name}
                    </span>
                  </li>
                ))}
              </ul>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
                <Link
                  href="/docs/quickstart"
                  className="inline-flex items-center gap-1 font-medium text-accent hover:underline"
                >
                  Read the quickstart
                  <ArrowUpRight className="size-3.5" aria-hidden="true" />
                </Link>
                <Link
                  href="/llms.txt"
                  className="inline-flex items-center gap-1 text-foreground-secondary hover:text-foreground"
                >
                  llms.txt
                  <ArrowUpRight className="size-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </Reveal>

          <Reveal delay={90}>
            <div className="flex flex-col gap-3">
              <CopyCommand command="npx skills add FormivoDev/skills" />
              <p className="flex items-center gap-2 text-[11.5px] leading-5 text-foreground-muted">
                <Terminal className="size-3.5 shrink-0" aria-hidden="true" />
                Works with agents that support skills. The command only installs documentation for
                the agent; it never touches your deployment.
              </p>
            </div>
          </Reveal>
        </div>

        <Reveal delay={140}>
          <ol className="grid gap-px overflow-hidden rounded-xl border border-border bg-border md:grid-cols-3">
            {steps.map((step) => (
              <li key={step.number} className="flex flex-col gap-2 bg-surface p-6">
                <span className="font-mono text-[10px] tracking-[0.14em] text-accent uppercase">
                  {step.number}
                </span>
                <h3 className="text-[15px] font-semibold tracking-tight text-foreground">
                  {step.title}
                </h3>
                <p className="text-[12.5px] leading-6 text-foreground-secondary">{step.body}</p>
              </li>
            ))}
          </ol>
        </Reveal>
      </Container>
    </section>
  );
}
