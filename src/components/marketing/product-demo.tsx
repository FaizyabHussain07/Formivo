import { JsonLd } from "@/components/marketing/structured-data";
import { SectionHeading } from "@/components/marketing/section-heading";
import { Container } from "@/components/ui/container";
import { founder } from "@/config/founder";
import { ogImageUrl } from "@/lib/seo";

/**
 * Demo video section.
 *
 * The recorded walkthrough is the public YouTube video. An optional self-hosted MP4
 * (`NEXT_PUBLIC_FORMIVO_DEMO_VIDEO_URL`) takes precedence when provided; otherwise the
 * YouTube player is embedded from youtube-nocookie.com and only fetched near the viewport.
 */
export function ProductDemo() {
  const videoUrl =
    process.env.NEXT_PUBLIC_FORMIVO_DEMO_VIDEO_URL ?? process.env.FORMIVO_DEMO_VIDEO_URL;
  const youtubeEmbedUrl = `https://www.youtube-nocookie.com/embed/${founder.youtube.id}?rel=0`;
  const embedUrl = videoUrl ?? youtubeEmbedUrl;
  const poster = ogImageUrl({
    title: "See how Formivo works",
    subtitle: "Connect a form, collect submissions, share one client view",
    kind: "product",
  });

  return (
    <section id="demo" className="scroll-mt-20 border-b border-border bg-surface-muted/30">
      <Container className="flex flex-col gap-8 py-20 sm:py-24">
        <SectionHeading
          eyebrow="Product demo"
          title="See how Formivo works."
          description="From connecting a website form to sharing organized submissions with a client, see the complete workflow."
          titleClassName="max-w-2xl"
        />

        <JsonLd
          data={{
            "@context": "https://schema.org",
            "@type": "VideoObject",
            name: "See how Formivo works",
            description:
              "A walkthrough of connecting a website form to Formivo, managing the submissions and sharing a read-only client view.",
            thumbnailUrl: [poster],
            uploadDate: "2026-11-14",
            contentUrl: videoUrl ?? founder.youtube.watchUrl,
            embedUrl,
          }}
        />

        <figure className="overflow-hidden rounded-2xl border border-border bg-surface">
          {videoUrl ? (
            <video
              controls
              preload="none"
              playsInline
              poster={poster}
              className="aspect-video w-full bg-brand-ink"
              aria-label="Formivo product walkthrough"
            >
              <source src={videoUrl} />
              Your browser does not support embedded video. You can open the demo directly.
            </video>
          ) : (
            <iframe
              src={youtubeEmbedUrl}
              title={founder.youtube.title}
              loading="lazy"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
              className="aspect-video w-full bg-brand-ink"
            />
          )}
          <figcaption className="border-t border-border px-5 py-3 text-xs leading-5 text-foreground-muted">
            A short walkthrough of the real interface: creating a form, receiving a submission, and
            inviting a client to a read-only view of that form. The video plays from YouTube only
            after you press play; nothing autoplays.
          </figcaption>
        </figure>
      </Container>
    </section>
  );
}
