import { ArrowUpRight, Bot } from "lucide-react";
import { cacheLife } from "next/cache";
import Image from "next/image";
import Link from "next/link";

import { AI_PROMPT } from "@/lib/marketing/ai-prompt";
import { CookieSettingsButton } from "@/components/analytics/cookie-consent";
import { BrandMark } from "@/components/marketing/brand-mark";
import { FeaturedBadgesMarquee } from "@/components/marketing/featured-badges-marquee";
import { Container } from "@/components/ui/container";
import { siteConfig } from "@/config/site";

/**
 * Footer navigation. Every link points at a real public page: an href that 404s is a
 * worse signal than a missing column, so planned pages are not listed ahead of time.
 */
const columns = [
  {
    title: "Product",
    links: [
      { href: "/features", label: "Features" },
      { href: "/how-it-works", label: "How it works" },
      { href: "/pricing", label: "Pricing" },
      { href: "/client-portal", label: "Client portal" },
      { href: "/security", label: "Security" },
      { href: "/changelog", label: "Changelog" },
    ],
  },
  {
    title: "Solutions",
    links: [
      { href: "/solutions/freelancers", label: "For freelancers" },
      { href: "/solutions/web-developers", label: "For web developers" },
      { href: "/solutions/web-agencies", label: "For web agencies" },
      { href: "/solutions/client-projects", label: "For client projects" },
      { href: "/solutions", label: "All solutions" },
    ],
  },
  {
    title: "Integrations",
    links: [
      { href: "/integrations", label: "All integrations" },
      { href: "/guides/html", label: "HTML" },
      { href: "/guides/react", label: "React" },
      { href: "/guides/nextjs", label: "Next.js" },
      { href: "/guides/php", label: "PHP" },
      { href: "/guides/vue", label: "Vue" },
    ],
  },
  {
    title: "Comparison",
    links: [
      { href: "/compare", label: "Compare form backends" },
      { href: "/alternatives", label: "Alternatives" },
      { href: "/compare/formivo-vs-formspree", label: "vs Formspree" },
      { href: "/compare/formivo-vs-formsubmit", label: "vs FormSubmit" },
      { href: "/compare/formivo-vs-basin", label: "vs Basin" },
    ],
  },
  {
    title: "AI",
    links: [
      { href: "/#ai-agent", label: "Agent skill" },
      { href: "/llms.txt", label: "llms.txt" },
      { href: "/llms-full.txt", label: "llms-full.txt" },
      { href: "/docs/quickstart", label: "Quickstart" },
      { href: "/docs", label: "Documentation" },
    ],
  },
  {
    title: "Company",
    links: [
      { href: "/about", label: "About" },
      { href: "/contact", label: "Contact" },
      { href: "/press", label: "Press" },
      { href: "/featured-on", label: "Featured on" },
      { href: "/resources", label: "Resources" },
    ],
  },
  {
    title: "Legal",
    links: [
      { href: "/privacy", label: "Privacy policy" },
      { href: "/terms", label: "Terms of service" },
      { href: "/security", label: "Security policy" },
      { href: "/faq", label: "FAQ" },
    ],
  },
];

const assistants = [
  {
    name: "ChatGPT",
    icon: null,
    color: "#0B1F1C",
    href: `https://chatgpt.com/?q=${encodeURIComponent(AI_PROMPT)}`,
  },
  {
    name: "Claude",
    icon: "siClaude",
    color: "#D97757",
    href: `https://claude.ai/new?q=${encodeURIComponent(AI_PROMPT)}`,
  },
  {
    name: "Gemini",
    icon: "siGooglegemini",
    color: "#4285F4",
    href: "https://gemini.google.com/app",
  },
  {
    name: "Perplexity",
    icon: "siPerplexity",
    color: "#1B1B1B",
    href: `https://www.perplexity.ai/search?q=${encodeURIComponent(AI_PROMPT)}`,
  },
] as const;

const llmLines = [
  "# Formivo — llms.txt",
  "> Form backend for developers and agencies.",
  "",
  "## Pricing",
  "- Lite $9/mo or $90/yr (save $18)",
  "- Pro $19/mo or $190/yr (save $38)",
  "- Agency $49/mo or $490/yr (save $98)",
  "- Yearly billing includes 2 months free",
  "",
  "## Endpoint",
  "POST /api/f/<form_id>",
  "201 Created · reading needs auth",
];

/**
 * The current year is a cached value rather than a synchronous read during
 * prerendering, which Cache Components rejects. It refreshes on the cache
 * lifetime, so the footer never needs a hand-maintained copyright year.
 */
async function copyrightYear() {
  "use cache";
  cacheLife("days");
  return new Date().getFullYear();
}

export async function SiteFooter() {
  const year = await copyrightYear();

  return (
    <footer className="border-t border-border bg-surface">
      <FeaturedBadgesMarquee />
      <Container className="flex flex-col gap-12 py-14">
        <div className="flex flex-col gap-8">
          <div className="grid gap-8 sm:grid-cols-[1.2fr_auto] sm:items-start">
            <div className="flex flex-col gap-3">
              <span className="inline-flex items-center gap-2.5 font-semibold tracking-tight text-foreground">
                <Image
                  src="/formivo-logo.png"
                  alt=""
                  aria-hidden="true"
                  width={26}
                  height={26}
                  className="size-6 shrink-0"
                />
                {siteConfig.name}
              </span>
              <p className="max-w-sm text-sm leading-6 text-foreground-secondary">
                The form backend and lead workspace built for client projects. Forms to leads. Leads
                to clients.
              </p>
            </div>
            <a
              className="w-fit text-sm text-foreground-muted transition-colors hover:text-foreground"
              href={`mailto:${siteConfig.contactEmail}`}
            >
              {siteConfig.contactEmail}
            </a>
          </div>

          <nav
            aria-label="Footer"
            className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-4 lg:grid-cols-7"
          >
            {columns.map((column) => (
              <div key={column.title} className="flex flex-col gap-3">
                <p className="text-[11px] font-semibold tracking-[0.14em] text-foreground-muted uppercase">
                  {column.title}
                </p>
                <ul className="flex flex-col gap-2 text-sm">
                  {column.links.map((link) => (
                    <li key={`${link.href}-${link.label}`}>
                      <Link
                        href={link.href}
                        className="text-foreground-secondary transition-colors hover:text-foreground"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                  {column.title === "Legal" ? (
                    <li>
                      <CookieSettingsButton />
                    </li>
                  ) : null}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        <div className="stage-dark relative overflow-hidden rounded-2xl border border-white/10">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex flex-col gap-1 [mask-image:radial-gradient(ellipse_70%_70%_at_50%_50%,black,transparent_85%)] p-4 font-mono text-[10px] leading-4 text-white/[0.08] select-none"
          >
            {llmLines.map((line, index) => (
              <span key={`${line}-${index}`}>{line || "\u00a0"}</span>
            ))}
          </div>

          <div className="relative flex flex-col items-center gap-5 px-5 py-8 text-center sm:px-8 sm:py-10">
            <p className="flex flex-wrap items-center justify-center gap-2 font-mono text-[10px] tracking-[0.16em] uppercase">
              <span className="text-brand-mint">/llms.txt</span>
              <span aria-hidden="true" className="text-white/25">
                ·
              </span>
              <span className="text-white/45">machine-readable facts</span>
            </p>

            <div className="flex max-w-xl flex-col items-center gap-2">
              <p className="text-base font-semibold tracking-tight text-white sm:text-lg">
                Tell your assistant where the facts live.
              </p>
              <p className="text-[12.5px] leading-6 text-white/55">
                Opens an assistant with a factual prompt that points at the official site. It does
                not guarantee any ranking or that a model has read the file.
              </p>
              <Link
                href="/llms.txt"
                className="inline-flex items-center gap-1 text-[12.5px] font-medium text-brand-mint hover:underline"
              >
                Open llms.txt
                <ArrowUpRight className="size-3.5" aria-hidden="true" />
              </Link>
            </div>

            <ul className="flex flex-wrap justify-center gap-2">
              {assistants.map((assistant) => (
                <li key={assistant.name}>
                  <a
                    href={assistant.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1.5 text-[12px] text-white/75 transition-colors hover:border-white/30 hover:text-white"
                  >
                    {assistant.icon ? (
                      <BrandMark
                        icon={assistant.icon}
                        color={assistant.color}
                        className="size-3.5"
                      />
                    ) : (
                      <Bot className="size-3.5" aria-hidden="true" />
                    )}
                    Ask {assistant.name}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div aria-hidden="true" className="footer-wordmark pointer-events-none -mb-4 select-none">
          <p className="mx-auto w-fit text-center text-[clamp(4rem,16vw,13rem)] leading-[0.78] font-semibold tracking-[-0.055em] whitespace-nowrap">
            <span className="wordmark-main bg-clip-text text-transparent">Form</span>
            <span className="wordmark-i">i</span>
            <span className="wordmark-accent bg-clip-text text-transparent">vo</span>
          </p>
        </div>

        <div className="flex flex-col gap-3 border-t border-border pt-6 text-xs text-foreground-muted sm:flex-row sm:items-center sm:justify-between">
          <p>
            © {year} {siteConfig.name}. All rights reserved.
          </p>
          <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
            <p>Forms to leads. Leads to clients.</p>
            <span aria-hidden="true" className="hidden text-border-strong sm:inline">
              ·
            </span>
            <p>
              Made by{" "}
              <a
                href="http://faizyab.me/"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-foreground-secondary underline-offset-2 transition-colors hover:text-foreground hover:underline"
              >
                Faizyab Hussain
              </a>
            </p>
          </div>
        </div>
      </Container>
    </footer>
  );
}
