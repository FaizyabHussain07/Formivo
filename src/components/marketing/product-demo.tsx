import { ArrowRight } from "lucide-react";
import Link from "next/link";

import { Reveal } from "@/components/marketing/reveal";
import { JsonLd } from "@/components/marketing/structured-data";
import { Container } from "@/components/ui/container";
import { SITE_URL } from "@/lib/seo";

const VIDEO_SRC = "/videos/formivo-product-demo.mp4";
const POSTER_SRC = "/videos/formivo-product-demo-poster.jpg";

const steps = [
  "Create a form and copy its endpoint",
  "Receive and read a real submission",
  "Invite a client to a read-only view",
];

export function ProductDemo() {
  const posterUrl = `${SITE_URL}${POSTER_SRC}`;
  const contentUrl = `${SITE_URL}${VIDEO_SRC}`;

  return (
    <section id="demo" className="scroll-mt-20 border-b border-border bg-surface-muted/30">
      <Container className="flex flex-col gap-9 py-20 sm:py-24">
        <Reveal>
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between lg:gap-12">
            <div className="flex flex-col items-start">
              <span className="eyebrow">Product demo</span>
              <h2 className="mt-4 max-w-2xl text-3xl leading-[1.12] font-semibold tracking-[-0.025em] text-balance text-foreground sm:text-4xl lg:text-[2.65rem]">
                See the whole workflow, start to finish.
              </h2>
              <p className="mt-4 max-w-xl text-[14.5px] leading-7 text-foreground-secondary">
                A recorded walkthrough of the real interface: connecting a website form, reading the
                submission, and sharing it with the client who owns it.
              </p>
            </div>

            <div className="flex flex-col gap-3 lg:items-end lg:text-right">
              <p className="font-mono text-[10px] tracking-[0.16em] text-foreground-muted uppercase">
                1:54 · Real interface · Sample data
              </p>
              <Link
                href="/docs/quickstart"
                className="inline-flex items-center gap-1 text-sm font-medium text-accent transition-colors hover:text-accent-hover"
              >
                Read the quickstart
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </Reveal>

        <JsonLd
          data={{
            "@context": "https://schema.org",
            "@type": "VideoObject",
            name: "See how Formivo works",
            description:
              "A walkthrough of connecting a website form to Formivo, managing the submissions and sharing a read-only client view.",
            thumbnailUrl: [posterUrl],
            uploadDate: "2026-11-27",
            duration: "PT1M54S",
            contentUrl,
          }}
        />

        <Reveal delay={80}>
          <figure className="overflow-hidden rounded-2xl border border-border bg-brand-ink shadow-[0_40px_100px_-60px_rgb(11_31_42/0.65)]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-white/[0.03] px-4 py-3">
              <div className="flex items-center gap-2">
                <span className="size-2.5 rounded-full bg-white/15" aria-hidden="true" />
                <span className="size-2.5 rounded-full bg-white/15" aria-hidden="true" />
                <span className="size-2.5 rounded-full bg-white/15" aria-hidden="true" />
                <span className="ml-2 rounded-md border border-white/10 px-2.5 py-0.5 font-mono text-[10px] text-white/45">
                  formivo.faizyab.me/demo
                </span>
              </div>
              <span className="rounded-md border border-white/10 bg-white/[0.06] px-2.5 py-0.5 font-mono text-[10px] text-white/55">
                Walkthrough · 1:54
              </span>
            </div>

            <video
              controls
              preload="metadata"
              playsInline
              poster={POSTER_SRC}
              className="aspect-video w-full bg-brand-ink"
              aria-label="Formivo product walkthrough"
            >
              <source src={VIDEO_SRC} type="video/mp4" />
              Your browser does not support embedded video. You can open the demo directly.
            </video>

            <figcaption className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-white/10 bg-white/[0.03] px-4 py-4 sm:px-5">
              <ol className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] text-white/55">
                {steps.map((step, index) => (
                  <li key={step} className="flex items-center gap-1.5">
                    <span className="font-mono text-[9px] text-brand-mint">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    {step}
                  </li>
                ))}
              </ol>
              <p className="text-[10.5px] text-white/35">
                The video does not autoplay and shows sample data only.
              </p>
            </figcaption>
          </figure>
        </Reveal>
      </Container>
    </section>
  );
}
