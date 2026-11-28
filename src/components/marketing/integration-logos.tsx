import { ArrowUpRight, Globe } from "lucide-react";
import Link from "next/link";
import * as simpleIcons from "simple-icons";

import { Reveal } from "@/components/marketing/reveal";
import { SectionHeading } from "@/components/marketing/section-heading";
import { Container } from "@/components/ui/container";

/**
 * Only stacks with a real integration guide are listed. Marks come from Simple Icons
 * (CC0). Names are always visible, so a missing glyph never hides what is supported.
 */
const stacks = [
  { name: "HTML", href: "/guides/html", icon: "siHtml5", color: "#E34F26" },
  { name: "React", href: "/guides/react", icon: "siReact", color: "#087EA4" },
  { name: "Next.js", href: "/guides/nextjs", icon: "siNextdotjs", color: "#0B1F1C" },
  { name: "Vue", href: "/guides/vue", icon: "siVuedotjs", color: "#42B883" },
  { name: "Nuxt", href: "/guides/nuxt", icon: "siNuxt", color: "#059669" },
  { name: "JavaScript", href: "/guides/javascript", icon: "siJavascript", color: "#B58900" },
  { name: "PHP", href: "/guides/php", icon: "siPhp", color: "#777BB4" },
  { name: "Laravel", href: "/guides/laravel", icon: "siLaravel", color: "#FF2D20" },
  { name: "Node.js", href: "/guides/node", icon: "siNodedotjs", color: "#5FA04E" },
  { name: "Express", href: "/guides/express", icon: "siExpress", color: "#0B1F1C" },
  { name: "Python", href: "/guides/python", icon: "siPython", color: "#3776AB" },
  { name: "Django", href: "/guides/django", icon: "siDjango", color: "#092E20" },
  { name: "Flask", href: "/guides/flask", icon: "siFlask", color: "#0B1F1C" },
  { name: "Static sites", href: "/guides/static", icon: null, color: "#0F766E" },
] as const;

function brandPath(name: string): string | undefined {
  const icon = (simpleIcons as unknown as Record<string, { path?: string } | undefined>)[name];
  return typeof icon?.path === "string" ? icon.path : undefined;
}

export function IntegrationLogos() {
  return (
    <section aria-labelledby="compatibility-heading" className="border-b border-border">
      <Container className="flex flex-col gap-10 py-20 sm:py-24">
        <Reveal>
          <SectionHeading
            eyebrow="Works with your stack"
            title="One endpoint. Every framework that can POST."
            description="No SDK and no vendor lock-in. If your stack can send an HTTP request, it works. Each of these stacks has a tested guide with a working example."
            actions={
              <Link
                href="/guides"
                className="inline-flex items-center gap-1 text-sm font-medium text-accent transition-colors hover:text-accent-hover"
              >
                All integration guides
                <ArrowUpRight className="size-3.5" aria-hidden="true" />
              </Link>
            }
          />
        </Reveal>

        <Reveal delay={80}>
          <ul className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border bg-border sm:grid-cols-4 lg:grid-cols-7">
            {stacks.map((stack) => {
              const path = stack.icon ? brandPath(stack.icon) : undefined;
              return (
                <li key={stack.name}>
                  <Link
                    href={stack.href}
                    className="group flex h-full flex-col items-center justify-center gap-2.5 bg-surface px-3 py-6 transition-colors hover:bg-surface-muted"
                  >
                    {path ? (
                      <svg
                        viewBox="0 0 24 24"
                        role="img"
                        aria-hidden="true"
                        className="size-7 opacity-80 transition-opacity group-hover:opacity-100"
                        fill={stack.color}
                      >
                        <path d={path} />
                      </svg>
                    ) : (
                      <Globe
                        aria-hidden="true"
                        className="size-7 opacity-80 transition-opacity group-hover:opacity-100"
                        style={{ color: stack.color }}
                      />
                    )}
                    <span className="text-[12.5px] font-medium text-foreground-secondary transition-colors group-hover:text-foreground">
                      {stack.name}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </Reveal>

        <p className="text-[12.5px] leading-6 text-foreground-muted">
          Not listed? Any language that can make an HTTP request works. Read the{" "}
          <Link href="/docs/api" className="text-accent hover:underline">
            API reference
          </Link>{" "}
          for body formats, reserved fields and status codes.
        </p>
      </Container>
    </section>
  );
}
