/**
 * Paddle.js loading and typing, shared by every checkout surface.
 *
 * The script is loaded once per page. The client token it is initialised with is the
 * public client-side token; the API key never reaches the browser.
 */

export type PaddleEnvironment = "sandbox" | "production";

export type PricePreviewLineItem = {
  price?: { id?: string } | null;
  formattedTotals?: { total?: string | null } | null;
  formatted_totals?: { total?: string | null } | null;
};

export type PricePreviewResult = {
  data?: {
    currency_code?: string;
    details?: {
      lineItems?: PricePreviewLineItem[];
      line_items?: PricePreviewLineItem[];
    } | null;
  } | null;
};

export type PaddleGlobal = {
  Environment: { set: (environment: PaddleEnvironment) => void };
  Initialize: (options: {
    token: string;
    eventCallback?: (event: { name?: string }) => void;
    checkout?: { settings?: Record<string, unknown> };
  }) => void;
  PricePreview: (options: {
    items: { priceId: string; quantity: number }[];
    address?: { countryCode: string };
  }) => Promise<PricePreviewResult>;
  Checkout: { open: (options: Record<string, unknown>) => void };
};

declare global {
  interface Window {
    Paddle?: PaddleGlobal;
  }
}

const PADDLE_SCRIPT_ID = "formivo-paddle";
let paddleLoader: Promise<PaddleGlobal | null> | null = null;

/** Loads Paddle.js once and waits for it to be usable, or resolves null if blocked. */
export function loadPaddle(): Promise<PaddleGlobal | null> {
  if (typeof window === "undefined") return Promise.resolve(null);
  if (window.Paddle) return Promise.resolve(window.Paddle);
  if (paddleLoader) return paddleLoader;

  paddleLoader = new Promise((resolve) => {
    const existing = document.getElementById(PADDLE_SCRIPT_ID) as HTMLScriptElement | null;
    const script = existing ?? document.createElement("script");
    const done = () => resolve(window.Paddle ?? null);
    script.addEventListener("load", done, { once: true });
    script.addEventListener("error", () => resolve(null), { once: true });
    if (!existing) {
      script.id = PADDLE_SCRIPT_ID;
      script.src = "https://cdn.paddle.com/paddle/v2/paddle.js";
      script.async = true;
      document.head.appendChild(script);
    }
  });

  return paddleLoader;
}

/** Total Paddle formatted for display. Never re-formatted or recalculated here. */
export function lineItemTotal(item: PricePreviewLineItem | undefined): string | null {
  return item?.formattedTotals?.total ?? item?.formatted_totals?.total ?? null;
}
