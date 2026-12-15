import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { getCloudflareContext } from "@opennextjs/cloudflare";
import { ImageResponse } from "next/og";

/**
 * Social share card generator.
 *
 * Content pages use this dynamic route so each shared link has a distinct card.
 * The homepage and brand-level shares use a static product card instead.
 *
 * The design is intentionally premium and restrained: a dark software-style card,
 * the real logo, one strong headline, one short subtitle and a small dashboard
 * preview on the right. No decorative noise and no AI-style gradient clutter.
 */
const MAX_TITLE = 120;
const MAX_SUBTITLE = 160;
const KINDS = ["product", "blog", "guide", "comparison", "docs"] as const;
type Kind = (typeof KINDS)[number];

const KIND_LABEL: Record<Kind, string> = {
  product: "Form backend for developers",
  blog: "Formivo blog",
  guide: "Integration guide",
  comparison: "Comparison",
  docs: "Documentation",
};

function clean(value: string | null, max: number): string {
  return (value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
}

function sizeFor(title: string): number {
  if (title.length > 84) return 46;
  if (title.length > 54) return 54;
  return 62;
}

/** Inline the logo so the card never depends on a network fetch from the server. */
async function logoDataUrl(request: Request): Promise<string | null> {
  // Workers do not expose the repository filesystem. Read the static asset through
  // the ASSETS binding when it exists, and fall back to disk for Node hosts.
  try {
    const { env } = getCloudflareContext();
    const assets = (env as { ASSETS?: { fetch(input: Request | URL): Promise<Response> } }).ASSETS;
    if (assets) {
      const response = await assets.fetch(new URL("/formivo-logo.png", request.url));
      if (response.ok) {
        const bytes = Buffer.from(await response.arrayBuffer());
        return `data:image/png;base64,${bytes.toString("base64")}`;
      }
    }
  } catch {
    // Not running on Cloudflare (or no context): use the filesystem below.
  }
  try {
    const file = await readFile(join(process.cwd(), "public", "formivo-logo.png"));
    return `data:image/png;base64,${file.toString("base64")}`;
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const logo = await logoDataUrl(request);
  const title =
    clean(url.searchParams.get("title"), MAX_TITLE) || "Forms to leads, without a backend";
  const subtitle =
    clean(url.searchParams.get("subtitle"), MAX_SUBTITLE) ||
    "Connect the forms you already built. Manage every submission. Share a read-only client view.";
  const rawKind = url.searchParams.get("kind");
  const kind: Kind = KINDS.includes(rawKind as Kind) ? (rawKind as Kind) : "product";

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "64px 76px",
        background: "#0b1220",
        backgroundImage:
          "radial-gradient(circle at 96% 8%, rgba(45,212,191,0.12), transparent 40%), linear-gradient(180deg, #0b1220 0%, #0a0f18 100%)",
        color: "#e2e8f0",
        fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, Arial, sans-serif",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          {logo ? (
            // eslint-disable-next-line @next/next/no-img-element -- Satori ImageResponse cannot render next/image.
            <img
              alt="Formivo"
              src={logo}
              width={48}
              height={48}
              style={{
                width: 48,
                height: 48,
                borderRadius: 12,
                background: "#0a0f18",
                padding: 6,
                boxShadow: "0 6px 14px rgba(0,0,0,0.25)",
              }}
            />
          ) : null}
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span
              style={{ fontSize: 24, fontWeight: 700, letterSpacing: "-0.02em", color: "#ffffff" }}
            >
              formivo
            </span>
            <span
              style={{
                fontSize: 12,
                color: "#94a3b8",
                letterSpacing: "0.14em",
                textTransform: "uppercase",
              }}
            >
              {KIND_LABEL[kind]}
            </span>
          </div>
        </div>

        <span
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            border: "1px solid #e2e8f0",
            background: "#ffffff",
            color: "#334155",
            borderRadius: 999,
            padding: "8px 16px",
            fontSize: 16,
          }}
        >
          <span style={{ width: 8, height: 8, borderRadius: 999, background: "#14b8a6" }} />
          No API keys
        </span>
      </div>

      <div style={{ display: "flex", alignItems: "flex-end", gap: 48, flex: 1, paddingTop: 40 }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 22, flex: 1, maxWidth: 720 }}>
          <span
            style={{
              fontSize: sizeFor(title),
              fontWeight: 700,
              lineHeight: 1.05,
              letterSpacing: "-0.03em",
              color: "#ffffff",
            }}
          >
            {title}
          </span>
          <span style={{ fontSize: 20, lineHeight: 1.45, color: "#94a3b8", maxWidth: 640 }}>
            {subtitle}
          </span>
          <div style={{ display: "flex", gap: 10, marginTop: 6 }}>
            {["One POST endpoint", "Client portal", "Row-level security"].map((label) => (
              <span
                key={label}
                style={{
                  display: "flex",
                  alignItems: "center",
                  border: "1px solid #334155",
                  background: "#111827",
                  color: "#cbd5e1",
                  borderRadius: 8,
                  padding: "7px 12px",
                  fontSize: 13,
                }}
              >
                {label}
              </span>
            ))}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 12,
            width: 330,
            border: "1px solid #1e293b",
            background: "#111827",
            borderRadius: 14,
            padding: 18,
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span
              style={{
                fontSize: 12,
                color: "#64748b",
                textTransform: "uppercase",
                letterSpacing: "0.08em",
              }}
            >
              Submissions
            </span>
            <span style={{ fontSize: 12, color: "#2dd4bf" }}>+24%</span>
          </div>
          <span
            style={{ fontSize: 36, fontWeight: 700, letterSpacing: "-0.03em", color: "#ffffff" }}
          >
            1,284
          </span>
          <div style={{ display: "flex", alignItems: "flex-end", gap: 5, height: 74 }}>
            {[38, 52, 44, 66, 58, 78, 70, 92, 84].map((height, index) => (
              <div
                key={index}
                style={{
                  width: 20,
                  height: `${height}%`,
                  borderRadius: 4,
                  background: index === 8 ? "#2dd4bf" : "#1e293b",
                  opacity: index === 8 ? 1 : 0.85,
                  boxShadow: index === 8 ? "0 0 12px rgba(45,212,191,0.4)" : "none",
                }}
              />
            ))}
          </div>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              borderTop: "1px solid #1e293b",
              paddingTop: 10,
              fontSize: 12,
              color: "#64748b",
            }}
          >
            <span>Recent lead · New</span>
            <span style={{ color: "#2dd4bf" }}>Live</span>
          </div>
        </div>
      </div>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          borderTop: "1px solid #1e293b",
          paddingTop: 22,
          fontSize: 15,
          color: "#64748b",
        }}
      >
        <span>formivo.faizyab.me</span>
        <span style={{ color: "#2dd4bf", fontWeight: 600 }}>Forms to leads. Leads to clients.</span>
      </div>
    </div>,
    {
      width: 1200,
      height: 630,
      headers: {
        "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
      },
    },
  );
}
