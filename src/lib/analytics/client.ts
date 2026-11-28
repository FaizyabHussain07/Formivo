import { CLARITY_PROJECT_ID, GA_MEASUREMENT_ID, isGaMeasurementId } from "./config";
import {
  isOncePerSession,
  isValidEventName,
  type AnalyticsEvent,
  type AnalyticsProperties,
} from "./events";
import { attributionProperties, readAttribution } from "./attribution";

type AnalyticsConfig = {
  gaMeasurementId?: string;
  clarityProjectId?: string;
  posthogKey?: string;
  posthogHost?: string;
  /** Session replay is opt-in: it records screens, so it is off unless configured. */
  replayEnabled?: boolean;
};

type PosthogClient = {
  init: (key: string, options: Record<string, unknown>) => void;
  capture: (event: string, properties?: Record<string, unknown>) => void;
  identify: (distinctId: string, properties?: Record<string, unknown>) => void;
  reset: () => void;
  opt_out_capturing?: () => void;
  opt_in_capturing?: () => void;
};

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
    clarity?: (...args: unknown[]) => void;
    posthog?: PosthogClient;
    /** Set by the head bootstrap so the tag is configured exactly once. */
    __formivoGaConfigured?: boolean;
  }
}

const CONFIG: AnalyticsConfig = {
  gaMeasurementId: GA_MEASUREMENT_ID,
  clarityProjectId: CLARITY_PROJECT_ID,
  posthogKey: process.env.NEXT_PUBLIC_POSTHOG_KEY,
  posthogHost: process.env.NEXT_PUBLIC_POSTHOG_HOST ?? "https://us.i.posthog.com",
  replayEnabled: process.env.NEXT_PUBLIC_POSTHOG_REPLAY === "1",
};

const POSTHOG_SCRIPT_ID = "formivo-posthog";
const GA_SCRIPT_ID = "formivo-ga";
const CLARITY_SCRIPT_ID = "formivo-clarity";

// A new key so visitors who were tracked before the banner existed are asked once.
const CONSENT_KEY = "formivo:cookie-consent";

let started = false;
/** Nothing is sent until the visitor accepts the cookie banner. */
let consentGranted = false;
let posthogReady = false;
/** Calls made before posthog-js finished loading, replayed once it is up. */
const posthogQueue: Array<() => void> = [];
const identifiedUsers = new Set<string>();

function runOnPosthog(run: () => void): void {
  if (posthogReady) run();
  else posthogQueue.push(run);
}

export function analyticsEnabled(): boolean {
  return Boolean(CONFIG.gaMeasurementId || CONFIG.clarityProjectId || CONFIG.posthogKey);
}

export function isConsentGranted(): boolean {
  return consentGranted;
}

/** A visitor who declines tracking stops every outbound call without a reload. */
export function setConsent(granted: boolean): void {
  consentGranted = granted;
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CONSENT_KEY, granted ? "granted" : "denied");
  } catch {
    // Storage can be unavailable; consent then lasts for the page session only.
  }

  updateGaConsent(granted);
  setGaDisabled(!granted);
  if (!granted) {
    window.posthog?.opt_out_capturing?.();
    // Clarity keeps loading in the background; this stops it from collecting more.
    window.clarity?.("consent", false);
    notifyConsentChange();
    return;
  }

  const alreadyStarted = started;
  initAnalytics();
  window.posthog?.opt_in_capturing?.();
  window.clarity?.("consent");
  // The first page view happened before the visitor answered; report it now.
  if (!alreadyStarted) trackPageView(window.location.pathname, window.location.search);
  notifyConsentChange();
}

/** Lets engagement listeners re-measure once tracking becomes allowed. */
function notifyConsentChange(): void {
  window.dispatchEvent(new Event("formivo:consent-changed"));
}

/** Null means the visitor has not answered the banner yet. */
export function readConsentChoice(): "granted" | "denied" | null {
  if (typeof window === "undefined") return null;
  try {
    const value = window.localStorage.getItem(CONSENT_KEY);
    return value === "granted" || value === "denied" ? value : null;
  } catch {
    return null;
  }
}

function loadScript(id: string, src: string, onLoad?: () => void): void {
  if (typeof document === "undefined") return;
  const existing = document.getElementById(id) as HTMLScriptElement | null;
  if (existing) {
    if (!onLoad) return;
    if (existing.dataset.loaded === "1") onLoad();
    else existing.addEventListener("load", onLoad, { once: true });
    return;
  }
  const script = document.createElement("script");
  script.id = id;
  script.async = true;
  script.src = src;
  if (onLoad) {
    script.addEventListener(
      "load",
      () => {
        script.dataset.loaded = "1";
        onLoad();
      },
      { once: true },
    );
  }
  document.head.appendChild(script);
}

function initGa4(measurementId: string): void {
  window.dataLayer = window.dataLayer ?? [];
  window.gtag =
    window.gtag ??
    function gtag() {
      // GTM only replays queued commands pushed as an arguments object; a plain
      // array is silently ignored and the hit never leaves the browser.
      // eslint-disable-next-line prefer-rest-params
      window.dataLayer?.push(arguments);
    };
  // The head bootstrap already configured the tag with Consent Mode defaults; only
  // configure here when that script did not run (for example an older cached page).
  if (!window.__formivoGaConfigured) {
    window.gtag("js", new Date());
    // Page views are sent explicitly on navigation so a client-side route change is
    // never counted twice. send_page_view:false is what prevents the duplicate that a
    // default gtag config would add on every SPA route change.
    window.gtag("config", measurementId, {
      send_page_view: false,
      // DebugView is opt-in per environment instead of always on.
      ...(process.env.NEXT_PUBLIC_ENVIRONMENT === "production" ? {} : { debug_mode: true }),
    });
    window.__formivoGaConfigured = true;
  }
  loadScript(GA_SCRIPT_ID, `https://www.googletagmanager.com/gtag/js?id=${measurementId}`);
}

/** Google Consent Mode v2: denied by default, upgraded only after the banner is accepted. */
function updateGaConsent(granted: boolean): void {
  if (typeof window === "undefined" || !CONFIG.gaMeasurementId) return;
  window.gtag?.("consent", "update", {
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
    analytics_storage: granted ? "granted" : "denied",
  });
}

function initClarity(projectId: string): void {
  // Clarity's snippet defines a queue stub first so calls made before its script
  // finishes downloading are replayed instead of being dropped.
  type ClarityStub = ((...args: unknown[]) => void) & { q?: unknown[][] };
  const stub: ClarityStub = (...args) => {
    stub.q = stub.q ?? [];
    stub.q.push(args);
  };
  stub.q = [];
  window.clarity = window.clarity ?? stub;
  loadScript(CLARITY_SCRIPT_ID, `https://www.clarity.ms/tag/${projectId}`);
}

function initPosthog(key: string, host: string, replayEnabled: boolean): void {
  // array.js only defines `window.posthog` once it has executed, so init waits for
  // the script's load event and every call made until then is replayed after init.
  loadScript(POSTHOG_SCRIPT_ID, `${host.replace(/\/$/, "")}/static/array.js`, () => {
    window.posthog?.init(key, {
      api_host: host,
      capture_pageview: false,
      capture_pageleave: true,
      autocapture: true,
      capture_dead_clicks: true,
      rageclick: true,
      enable_heatmaps: true,
      person_profiles: "identified_only",
      persistence: "localStorage+cookie",
      disable_session_recording: !replayEnabled,
      session_recording: replayEnabled
        ? { maskAllInputs: true, maskTextSelector: "[data-private]" }
        : undefined,
    });
    posthogReady = true;
    for (const queued of posthogQueue.splice(0)) {
      try {
        queued();
      } catch {
        // One replayed call must not break the rest.
      }
    }
  });
}

/** GA4 keeps a per-property kill switch in a window flag; denial sets it. */
function setGaDisabled(disabled: boolean): void {
  if (typeof window === "undefined" || !CONFIG.gaMeasurementId) return;
  const flag = `ga-disable-${CONFIG.gaMeasurementId.trim()}`;
  (window as unknown as Record<string, unknown>)[flag] = disabled;
}

/** Loads the platforms once, after hydration and only after consent. Never blocks the page. */
export function initAnalytics(): void {
  if (typeof window === "undefined" || started || !analyticsEnabled()) return;
  if (readConsentChoice() !== "granted") return;

  consentGranted = true;
  started = true;

  if (CONFIG.gaMeasurementId) {
    if (isGaMeasurementId(CONFIG.gaMeasurementId)) initGa4(CONFIG.gaMeasurementId.trim());
    else if (process.env.NODE_ENV !== "production")
      console.warn("NEXT_PUBLIC_GA_MEASUREMENT_ID is not a GA4 measurement id (G-XXXXXXX).");
  }
  updateGaConsent(true);
  if (CONFIG.clarityProjectId) initClarity(CONFIG.clarityProjectId);
  if (CONFIG.posthogKey)
    initPosthog(CONFIG.posthogKey, CONFIG.posthogHost ?? "", CONFIG.replayEnabled ?? false);
}

function sessionMarker(event: AnalyticsEvent): string {
  return `formivo:event:${event}`;
}

function alreadyTrackedThisSession(event: AnalyticsEvent): boolean {
  try {
    if (window.sessionStorage.getItem(sessionMarker(event))) return true;
    window.sessionStorage.setItem(sessionMarker(event), "1");
    return false;
  } catch {
    return false;
  }
}

/**
 * Sends one event to every configured platform. Safe to call before analytics has
 * loaded, on the server, or when a provider is unset: it never throws.
 */
export function track(event: AnalyticsEvent, properties: AnalyticsProperties = {}): void {
  if (typeof window === "undefined" || !consentGranted) return;
  if (!isValidEventName(event)) return;
  if (isOncePerSession(event) && alreadyTrackedThisSession(event)) return;

  const payload: Record<string, unknown> = {
    ...attributionProperties(readAttribution()),
    ...Object.fromEntries(
      Object.entries(properties).filter(([, value]) => value !== undefined && value !== null),
    ),
  };

  try {
    window.gtag?.("event", event, payload);
  } catch {
    // A blocked tag manager must not break the page.
  }

  runOnPosthog(() => {
    try {
      window.posthog?.capture(event, payload);
    } catch {
      // Same for PostHog.
    }
  });
}

/** A page view is a navigation, not a conversion, so it is never deduplicated. */
export function trackPageView(path: string, search = ""): void {
  if (typeof window === "undefined" || !consentGranted) return;
  const payload = {
    page_path: `${path}${search}`,
    page_title: document.title,
    ...attributionProperties(readAttribution()),
  };

  try {
    window.gtag?.("event", "page_view", {
      ...payload,
      page_location: window.location.href,
      page_referrer: document.referrer || undefined,
    });
  } catch {
    // ignore
  }
  runOnPosthog(() => {
    try {
      window.posthog?.capture("$pageview", {
        ...payload,
        $current_url: window.location.href,
        $referrer: document.referrer || undefined,
      });
    } catch {
      // ignore
    }
  });
}

/**
 * Scroll milestones (25/50/75/100%) are sent once per page view. GA4 gets them as
 * custom events so reports do not depend on enhanced measurement being enabled.
 */
export function trackScrollDepth(percent: number, path: string): void {
  if (typeof window === "undefined" || !consentGranted) return;
  const payload = {
    percent_scrolled: Math.max(0, Math.min(100, Math.round(percent))),
    page_path: path,
    ...attributionProperties(readAttribution()),
  };

  try {
    window.gtag?.("event", "scroll_depth", payload);
  } catch {
    // ignore
  }
  runOnPosthog(() => {
    try {
      window.posthog?.capture("scroll_depth", payload);
    } catch {
      // ignore
    }
  });
}

/** Every click that leaves the site, with its destination and visible label. */
export function trackOutboundClick(linkUrl: string, linkText?: string): void {
  if (typeof window === "undefined" || !consentGranted) return;
  let parsed: URL;
  try {
    parsed = new URL(linkUrl);
  } catch {
    return;
  }
  const payload = {
    link_url: parsed.href.slice(0, 500),
    link_domain: parsed.hostname,
    link_text: linkText?.trim().slice(0, 100) || undefined,
    page_path: `${window.location.pathname}${window.location.search}`,
    ...attributionProperties(readAttribution()),
  };

  try {
    window.gtag?.("event", "outbound_click", payload);
  } catch {
    // ignore
  }
  runOnPosthog(() => {
    try {
      window.posthog?.capture("outbound_click", payload);
    } catch {
      // ignore
    }
  });
}

/** Only an internal user id is sent; email and display name never leave the account. */
export function identifyUser(userId: string, properties: AnalyticsProperties = {}): void {
  if (typeof window === "undefined" || !consentGranted) return;
  if (identifiedUsers.has(userId)) return;
  identifiedUsers.add(userId);

  try {
    window.gtag?.("set", { user_id: userId });
  } catch {
    // ignore
  }
  runOnPosthog(() => {
    try {
      window.posthog?.identify(userId, {
        ...attributionProperties(readAttribution()),
        ...properties,
      });
    } catch {
      // ignore
    }
  });
}

export function resetAnalyticsIdentity(): void {
  identifiedUsers.clear();
  runOnPosthog(() => {
    try {
      window.posthog?.reset();
    } catch {
      // ignore
    }
  });
}
