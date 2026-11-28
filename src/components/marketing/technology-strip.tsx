import { ArrowUpRight } from "lucide-react";
import Link from "next/link";

import { Container } from "@/components/ui/container";

/**
 * Only stacks with a real integration guide or documented pattern are listed.
 * The endpoint accepts any HTTP client, which is stated plainly rather than
 * padded with logos we cannot support.
 */
const technologies = [
  { name: "HTML", href: "/guides/html" },
  { name: "React", href: "/guides/react" },
  { name: "Next.js", href: "/guides/nextjs" },
  { name: "Vue", href: "/guides/vue" },
  { name: "Nuxt", href: "/guides/nuxt" },
  { name: "JavaScript", href: "/guides/javascript" },
  { name: "PHP", href: "/guides/php" },
  { name: "Laravel", href: "/guides/laravel" },
  { name: "Node.js", href: "/guides/node" },
  { name: "Express", href: "/guides/express" },
  { name: "Python", href: "/guides/python" },
  { name: "Django", href: "/guides/django" },
  { name: "Flask", href: "/guides/flask" },
  { name: "Static sites", href: "/guides/static" },
];

export function TechnologyStrip() {
  return (
    <section aria-labelledby="compatibility-heading" className="border-b border-border">
      <Container className="flex flex-col gap-5 py-12 sm:py-14">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-3">
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-2">
            <span className="eyebrow">Works with your stack</span>
            <h2
              id="compatibility-heading"
              className="text-[14px] font-medium tracking-tight text-foreground"
            >
              Any framework that can send a POST.
            </h2>
          </div>
          <Link
            href="/guides"
            className="inline-flex items-center gap-1 text-[12.5px] font-medium text-accent transition-colors hover:text-accent-hover"
          >
            Integration guides
            <ArrowUpRight className="size-3.5" aria-hidden="true" />
          </Link>
        </div>

        <ul className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-border pt-5">
          {technologies.map((technology) => (
            <li key={technology.name}>
              <Link
                href={technology.href}
                className="group inline-flex items-center gap-1 text-[13px] text-foreground-secondary transition-colors hover:text-foreground"
              >
                {technology.name}
                <ArrowUpRight
                  className="size-3 text-foreground-muted opacity-0 transition-opacity group-hover:opacity-100"
                  aria-hidden="true"
                />
              </Link>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
