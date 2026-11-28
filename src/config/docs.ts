/**
 * Documentation information architecture.
 *
 * One source of truth for the sidebar, the search index, the previous/next pager and
 * the sitemap, so a new page cannot drift out of the navigation. Section titles are
 * listed for search hits; `src/config/docs.test.ts` fails if they stop matching the
 * rendered headings.
 */
export type DocSectionRef = {
  id: string;
  title: string;
};

export type DocPage = {
  title: string;
  href: string;
  description: string;
  keywords: string[];
  sections?: DocSectionRef[];
};

export type DocGroup = {
  title: string;
  pages: DocPage[];
};

export const DOCS_NAV: DocGroup[] = [
  {
    title: "Get started",
    pages: [
      {
        title: "Introduction",
        href: "/docs",
        description: "What Formivo is, what it stores, and how the pieces fit together.",
        keywords: ["overview", "form backend", "workspace", "endpoint", "submissions"],
        sections: [
          { id: "what-formivo-is", title: "What Formivo is" },
          { id: "concepts", title: "Core concepts" },
          { id: "request-lifecycle", title: "Request lifecycle" },
          { id: "whats-inside", title: "What is in these docs" },
          { id: "guarantees", title: "What Formivo does not do" },
        ],
      },
      {
        title: "Quickstart",
        href: "/docs/quickstart",
        description: "Create a form, copy its endpoint and receive your first submission.",
        keywords: ["first form", "curl", "html form", "test submission", "two minutes"],
        sections: [
          { id: "create", title: "1. Create a form" },
          { id: "copy-endpoint", title: "2. Copy the endpoint" },
          { id: "first-request", title: "3. Send one submission" },
          { id: "verify", title: "4. Verify it stored" },
          { id: "next", title: "5. Continue" },
        ],
      },
      {
        title: "Core concepts",
        href: "/docs/core-concepts",
        description:
          "Workspaces, forms, endpoints, submissions, lead statuses and client views, with how they relate.",
        keywords: ["glossary", "workspace", "form", "endpoint", "submission", "client view"],
        sections: [
          { id: "model", title: "The object model" },
          { id: "workspaces", title: "Workspaces" },
          { id: "forms", title: "Forms and endpoints" },
          { id: "submissions", title: "Submissions and statuses" },
          { id: "clients", title: "Client views" },
          { id: "usage", title: "Usage periods and limits" },
        ],
      },
      {
        title: "Account verification",
        href: "/docs/account-verification",
        description: "The six-digit email code, resend behavior and verified-only access.",
        keywords: ["email code", "verify account", "signup", "otp", "resend"],
        sections: [
          { id: "why", title: "Why verification is required" },
          { id: "flow", title: "The signup flow" },
          { id: "errors", title: "If the code does not work" },
          { id: "unverified", title: "What an unverified account cannot do" },
          { id: "related", title: "Related" },
        ],
      },
    ],
  },
  {
    title: "Forms",
    pages: [
      {
        title: "Create and configure a form",
        href: "/docs/forms",
        description:
          "Name a form, set a notification address, pause intake and understand the endpoint.",
        keywords: ["new form", "settings", "notification email", "pause", "endpoint", "form id"],
        sections: [
          { id: "create", title: "Create a form" },
          { id: "settings", title: "Form settings" },
          { id: "endpoint", title: "The endpoint" },
          { id: "pause", title: "Pause and resume" },
          { id: "origins", title: "Restrict browser origins" },
          { id: "ownership", title: "Ownership and plan limits" },
        ],
      },
    ],
  },
  {
    title: "Integrations",
    pages: [
      {
        title: "HTML forms",
        href: "/docs/html",
        description: "Point an existing <form> at a Formivo endpoint with no JavaScript.",
        keywords: ["form action", "no javascript", "static site", "honeypot", "redirect"],
        sections: [
          { id: "two-attributes", title: "Two attributes" },
          { id: "thank-you", title: "Thank-you page and honeypot" },
          { id: "extra-context", title: "Attach extra context" },
          { id: "content-types", title: "What is sent" },
        ],
      },
      {
        title: "JavaScript",
        href: "/docs/javascript",
        description: "Send submissions with fetch and handle success and failure states.",
        keywords: ["fetch", "formdata", "json", "idempotency", "error handling"],
        sections: [
          { id: "submit", title: "Send a submission" },
          { id: "wire-up", title: "Wire it to a form" },
          { id: "retries", title: "Retry without duplicates" },
        ],
      },
      {
        title: "React",
        href: "/docs/react",
        description: "A small controlled-form hook with validation and error handling.",
        keywords: ["react hook", "controlled form", "usestate", "react hook form"],
        sections: [
          { id: "hook", title: "The hook" },
          { id: "usage", title: "Use it in a form" },
          { id: "libraries", title: "With a form library" },
        ],
      },
      {
        title: "Next.js",
        href: "/docs/nextjs",
        description: "App Router and Route Handler patterns, including server actions.",
        keywords: ["app router", "server action", "route handler", "next.js 16"],
        sections: [
          { id: "choose", title: "Choose a pattern" },
          { id: "form-action", title: "Plain form action" },
          { id: "server-action", title: "Server action" },
          { id: "client-fetch", title: "Client fetch" },
          { id: "env", title: "Keep the form id in config" },
        ],
      },
    ],
  },
  {
    title: "Submissions",
    pages: [
      {
        title: "Submissions",
        href: "/docs/submissions",
        description: "How submissions are stored, filtered, exported and limited per plan.",
        keywords: ["inbox", "payload", "metadata", "csv", "plan limits"],
        sections: [
          { id: "stored", title: "What is stored" },
          { id: "statuses", title: "Lead statuses" },
          { id: "finding", title: "Finding a submission" },
          { id: "export", title: "CSV export" },
          { id: "limits", title: "Limits per plan" },
        ],
      },
      {
        title: "Lead management",
        href: "/docs/lead-management",
        description: "Work the inbox: statuses, search, analytics and handing leads to a client.",
        keywords: ["pipeline", "workflow", "search", "analytics", "statuses", "handoff"],
        sections: [
          { id: "workflow", title: "A status workflow that fits" },
          { id: "search", title: "Search and filters" },
          { id: "analytics", title: "Form analytics" },
          { id: "inbox", title: "Keeping the inbox useful" },
          { id: "handoff", title: "Handing leads to a client" },
        ],
      },
      {
        title: "Client portal",
        href: "/docs/client-portal",
        description: "Invite a client, scope their access and revoke it later.",
        keywords: ["client access", "read-only", "invite", "revoke", "viewers"],
        sections: [
          { id: "invite", title: "Invite a client" },
          { id: "access", title: "What a client can do" },
          { id: "security", title: "How the access is enforced" },
          { id: "limits", title: "Viewer limits" },
        ],
      },
    ],
  },
  {
    title: "Reference",
    pages: [
      {
        title: "API reference",
        href: "/docs/api",
        description: "Endpoint contract, request fields, responses, status codes and limits.",
        keywords: ["api", "post", "status codes", "cors", "rate limit", "idempotency"],
        sections: [
          { id: "endpoint", title: "Endpoint" },
          { id: "request", title: "Request" },
          { id: "idempotency", title: "Idempotency" },
          { id: "responses", title: "Responses" },
          { id: "status-codes", title: "Status codes" },
          { id: "limits", title: "Rate limits and quotas" },
          { id: "cors", title: "CORS and allowed domains" },
        ],
      },
      {
        title: "Spam protection",
        href: "/docs/spam-protection",
        description: "Honeypots, rate limits, origin rules and how to tune them.",
        keywords: ["spam", "honeypot", "rate limit", "origin", "captcha"],
        sections: [
          { id: "layers", title: "The layers that run" },
          { id: "honeypot", title: "Add a honeypot" },
          { id: "limits", title: "Understand the rate limits" },
          { id: "domains", title: "Restrict browser origins" },
          { id: "review", title: "Review instead of deleting" },
        ],
      },
      {
        title: "Security and privacy",
        href: "/docs/security",
        description:
          "Write-only endpoints, server-side authorization, row-level security and headers.",
        keywords: ["security", "privacy", "rls", "authorization", "csp", "data"],
        sections: [
          { id: "endpoint", title: "Write-only by design" },
          { id: "authorization", title: "Authorization is server-side" },
          { id: "database", title: "Row-level security" },
          { id: "transport", title: "Transport and headers" },
          { id: "data", title: "What data is stored" },
          { id: "report", title: "Reporting a problem" },
        ],
      },
    ],
  },
  {
    title: "Help",
    pages: [
      {
        title: "Troubleshooting",
        href: "/docs/troubleshooting",
        description: "The failures people actually hit, and the fix for each one.",
        keywords: ["errors", "404", "409", "429", "cors", "not appearing", "duplicates"],
        sections: [
          { id: "status", title: "By status code" },
          { id: "cors", title: "A CORS error in the browser" },
          { id: "not-stored", title: "A request succeeds but nothing appears" },
          { id: "duplicates", title: "A submission is stored twice" },
          { id: "access", title: "A client cannot see a form" },
        ],
      },
      {
        title: "FAQs",
        href: "/docs/faqs",
        description: "Short answers about accounts, endpoints, plans, data and client access.",
        keywords: ["faq", "questions", "billing", "free plan", "data ownership"],
        sections: [
          { id: "getting-started", title: "Getting started" },
          { id: "endpoints", title: "Endpoints and integrations" },
          { id: "submissions", title: "Submissions and leads" },
          { id: "clients", title: "Clients and access" },
          { id: "billing", title: "Plans and billing" },
        ],
      },
      {
        title: "Changelog",
        href: "/docs/changelog",
        description: "What shipped, in order, with dates.",
        keywords: ["releases", "updates", "history"],
      },
    ],
  },
];

export const DOCS_FLAT: DocPage[] = DOCS_NAV.flatMap((group) => group.pages);

export function findDocPage(href: string): DocPage | undefined {
  return DOCS_FLAT.find(
    (page) => page.href === href || (page.href !== "/docs" && href.startsWith(`${page.href}/`)),
  );
}

export function docsPager(href: string): { previous?: DocPage; next?: DocPage } {
  const index = DOCS_FLAT.findIndex(
    (page) => page.href === href || (page.href !== "/docs" && href.startsWith(`${page.href}/`)),
  );
  if (index === -1) return {};
  return { previous: DOCS_FLAT[index - 1], next: DOCS_FLAT[index + 1] };
}
