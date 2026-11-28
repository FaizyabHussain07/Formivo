import { DocPageLayout, DocProse, DocSection } from "@/components/docs/doc-page";
import { JsonLd, faqPageSchema } from "@/components/marketing/structured-data";
import { siteConfig } from "@/config/site";
import { docMetadata } from "@/lib/docs/metadata";

export const metadata = docMetadata({
  title: "FAQs",
  description:
    "Short, direct answers about Formivo accounts, endpoints, submissions, client access, plans and billing.",
  path: "/docs/faqs",
});

const groups: { id: string; title: string; items: { q: string; a: string }[] }[] = [
  {
    id: "getting-started",
    title: "Getting started",
    items: [
      {
        q: "What is Formivo?",
        a: "A form backend and lead dashboard for freelancers and agencies. Your form posts to one endpoint, the submission is stored and validated, and you manage the resulting leads across every client site.",
      },
      {
        q: "Do I have to rebuild my form?",
        a: "No. Any HTML form can point its action at a Formivo endpoint. React, Next.js and fetch-based forms post to the same URL with JSON.",
      },
      {
        q: "Is there a free plan?",
        a: "Yes. Free includes one active form, 100 submissions per month, one client view and no CSV export. Paid plans raise the form, submission and client allowances.",
      },
    ],
  },
  {
    id: "endpoints",
    title: "Endpoints and integrations",
    items: [
      {
        q: "Where do I find the endpoint?",
        a: `Open the form and switch to Integration. The endpoint is POST ${siteConfig.productionUrl}/api/f/ followed by the form id, and the same screen has copy-ready snippets.`,
      },
      {
        q: "Is the form id a secret?",
        a: "No. It is a public address that allows writes only. Anyone can POST to it, and nobody can read submissions from it.",
      },
      {
        q: "Do I need an API key?",
        a: "No. The endpoint is unauthenticated by design, which is why validation, rate limits, quotas and optional origin rules run on the server.",
      },
      {
        q: "Which content types are accepted?",
        a: "application/json, form-urlencoded and multipart without file parts. A request is capped at 256 KB, 100 fields and five levels of nesting; files are not accepted.",
      },
    ],
  },
  {
    id: "submissions",
    title: "Submissions and leads",
    items: [
      {
        q: "Will I get an email for every submission?",
        a: "Not yet. Submissions are delivered to the dashboard. A notification address can be saved on a form, but Formivo does not send submission emails in the current release.",
      },
      {
        q: "What happens when the monthly allowance is used?",
        a: "The endpoint returns 409 and stores nothing until the next window starts. Paid plans follow the billing cycle; the Free plan follows the UTC calendar month. No submission is silently dropped.",
      },
      {
        q: "Why did the same submission arrive twice?",
        a: "The browser or your script retried. Send an Idempotency-Key header with every retry; an identical retry returns the existing submission instead of creating a second row.",
      },
      {
        q: "Can I move a lead through a pipeline?",
        a: "Yes, through six manual statuses: new, read, contacted, qualified, converted and archived. No status changes automatically.",
      },
    ],
  },
  {
    id: "clients",
    title: "Clients and access",
    items: [
      {
        q: "Can a client change a lead status?",
        a: "No. Client views are read-only. Clients read submissions for the forms you shared and cannot edit, delete or see anything else.",
      },
      {
        q: "How many clients can I invite?",
        a: "Free includes one client account, Lite three, Pro ten and Agency fifty. A client account uses one seat however many of your forms you share with it.",
      },
      {
        q: "Does revoking access take effect immediately?",
        a: "Yes. Permissions are checked on every request, so a revoked client loses access in a session that is already open.",
      },
    ],
  },
  {
    id: "billing",
    title: "Plans and billing",
    items: [
      {
        q: "What do I save by paying yearly?",
        a: "Two months are free compared with twelve monthly payments, which is 16.67%. Lite is $90 a year, Pro $190 and Agency $490.",
      },
      {
        q: "What happens to my forms if I downgrade?",
        a: "Nothing is deleted. If the new plan allows fewer active forms, the oldest forms up to the allowance stay active and the newest surplus forms are paused until you resume one or upgrade.",
      },
      {
        q: "What happens when I cancel?",
        a: "Access continues to the end of the paid period, then the workspace returns to Free limits. Forms, submissions and client records are kept.",
      },
      {
        q: "Can I export submissions on the Free plan?",
        a: "No. CSV export is available on Lite, Pro and Agency, and it is enforced on the server rather than hidden in the interface.",
      },
    ],
  },
];

export default function Page() {
  return (
    <DocPageLayout
      href="/docs/faqs"
      title="FAQs"
      badge="Help"
      description="Direct answers to the questions that come up most often. Every answer describes behaviour that exists today."
    >
      {groups.map((group) => (
        <DocSection key={group.id} id={group.id} title={group.title}>
          <div className="flex flex-col divide-y divide-border rounded-xl border border-border">
            {group.items.map((item) => (
              <details key={item.q} className="group px-4 py-3">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-medium text-foreground marker:hidden">
                  {item.q}
                  <span
                    aria-hidden="true"
                    className="text-foreground-muted transition-transform group-open:rotate-45"
                  >
                    +
                  </span>
                </summary>
                <DocProse>
                  <p className="pt-2">{item.a}</p>
                </DocProse>
              </details>
            ))}
          </div>
        </DocSection>
      ))}

      <DocProse>
        <p>
          Still stuck? Start with{" "}
          <a href="/docs/troubleshooting" className="font-medium text-accent hover:underline">
            troubleshooting
          </a>{" "}
          or send the form id, response status and request time through{" "}
          <a href="/contact" className="font-medium text-accent hover:underline">
            contact
          </a>
          .
        </p>
      </DocProse>

      <JsonLd
        data={faqPageSchema(
          groups.flatMap((group) => group.items.map(({ q, a }) => ({ question: q, answer: a }))),
        )}
      />
    </DocPageLayout>
  );
}
