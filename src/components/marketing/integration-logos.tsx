import { ArrowUpRight, Globe } from "lucide-react";
import Link from "next/link";
import {
  siDjango,
  siExpress,
  siFlask,
  siHtml5,
  siJavascript,
  siLaravel,
  siNextdotjs,
  siNodedotjs,
  siNuxt,
  siPhp,
  siPython,
  siReact,
  siVuedotjs,
} from "simple-icons";

import { Reveal } from "@/components/marketing/reveal";
import { SectionHeading } from "@/components/marketing/section-heading";
import { Container } from "@/components/ui/container";

/**
 * Only stacks with a real integration guide are listed. Marks come from Simple Icons
 * (CC0). Names are always visible, so a missing glyph never hides what is supported.
 */
const stacks = [
  { name: "HTML", href: "/guides/html", icon: siHtml5.path, color: "#E34F26" },
  { name: "React", href: "/guides/react", icon: siReact.path, color: "#087EA4" },
  { name: "Next.js", href: "/guides/nextjs", icon: siNextdotjs.path, color: "#0B1F1C" },
  { name: "Vue", href: "/guides/vue", icon: siVuedotjs.path, color: "#42B883" },
  { name: "Nuxt", href: "/guides/nuxt", icon: siNuxt.path, color: "#059669" },
  { name: "JavaScript", href: "/guides/javascript", icon: siJavascript.path, color: "#B58900" },
  { name: "PHP", href: "/guides/php", icon: siPhp.path, color: "#777BB4" },
  { name: "Laravel", href: "/guides/laravel", icon: siLaravel.path, color: "#FF2D20" },
  { name: "Node.js", href: "/guides/node", icon: siNodedotjs.path, color: "#5FA04E" },
  { name: "Express", href: "/guides/express", icon: siExpress.path, color: "#0B1F1C" },
  { name: "Python", href: "/guides/python", icon: siPython.path, color: "#3776AB" },
  { name: "Django", href: "/guides/django", icon: siDjango.path, color: "#092E20" },
  { name: "Flask", href: "/guides/flask", icon: siFlask.path, color: "#0B1F1C" },
  { name: "Static sites", href: "/guides/static", icon: null, color: "#0F766E" },
] as const;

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
              const path = stack.icon ?? undefined;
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
