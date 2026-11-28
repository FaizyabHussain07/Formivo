import Link from "next/link";

import { Alert } from "@/components/ui/alert";
import { CodeBlock } from "@/components/ui/code-block";
import { DocPageLayout, DocProse, DocSection, DocSubHeading } from "@/components/docs/doc-page";
import { siteConfig } from "@/config/site";
import { docMetadata } from "@/lib/docs/metadata";
import { PLANS, PLAN_ORDER, formatLimit } from "@/lib/billing/plans";

export const metadata = docMetadata({
  title: "Create and configure a form",
  description:
    "Create a form, edit its settings, understand the endpoint, pause intake and restrict browser origins.",
  path: "/docs/forms",
});

export default function Page() {
  return (
    <DocPageLayout
      href="/docs/forms"
      title="Create and configure a form"
      badge="Dashboard"
      description="A form is one endpoint with a small set of settings. This page covers everything you can change, and what each change does to live traffic."
    >
      <DocSection id="create" title="Create a form">
        <DocProse>
          <p>
            Open <strong className="text-foreground">Forms</strong> and choose{" "}
            <strong className="text-foreground">New form</strong>. The name is required and limited
            to 120 characters; it is internal and never shown to visitors. Description and
            notification address are optional.
          </p>
          <p>
            Creating a form immediately opens its connect screen with the endpoint, copy-ready
            snippets and a test submission. You can return to it from the form&apos;s{" "}
            <strong className="text-foreground">Integration</strong> tab.
          </p>
        </DocProse>
        <Alert tone="info" title="The first form is free">
          The Free plan allows one active form. Pause it to create another, or see{" "}
          <a href="/pricing" className="font-medium text-accent hover:underline">
            pricing
          </a>{" "}
          for higher allowances.
        </Alert>
      </DocSection>

      <DocSection id="settings" title="Form settings">
        <DocProse>
          <p>
            The settings panel edits the name and description, and an optional notification address.
            Saving is immediate; there is nothing to publish.
          </p>
          <p>
            The notification address is stored with the form, but Formivo does not send submission
            emails yet. New leads appear in <strong className="text-foreground">Submissions</strong>
            , which is the delivery channel.
          </p>
        </DocProse>
        <DocSubHeading>What you cannot rename</DocSubHeading>
        <DocProse>
          <p>
            A form id never changes, so the endpoint is stable for the life of the form. Renaming a
            form does not affect the URL or any site already posting to it.
          </p>
        </DocProse>
      </DocSection>

      <DocSection id="endpoint" title="The endpoint">
        <CodeBlock
          title="Endpoint"
          language="http"
          code={`POST ${siteConfig.productionUrl}/api/f/YOUR_FORM_ID`}
        />
        <DocProse>
          <p>
            Copy the exact URL from the Integration tab rather than rebuilding it. The id is a
            random identifier, not a secret: it authorises writing, nothing else. The full request
            contract is in the{" "}
            <a href="/docs/api" className="font-medium text-accent hover:underline">
              API reference
            </a>
            .
          </p>
        </DocProse>
      </DocSection>

      <DocSection id="pause" title="Pause and resume">
        <DocProse>
          <p>
            Pausing stops new submissions without deleting anything. Requests to a paused form
            receive <code className="font-mono text-xs">409</code>; existing rows, statuses and
            exports stay exactly as they were. Resuming restores intake immediately.
          </p>
          <p>
            Only active forms count toward the plan. Pausing a form frees a slot you can use for a
            new one. When a plan shrinks below the number of active forms, the oldest forms up to
            the allowance stay active and the newest surplus forms are paused — never deleted — so
            you can choose which ones to bring back.
          </p>
        </DocProse>
      </DocSection>

      <DocSection id="origins" title="Restrict browser origins">
        <DocProse>
          <p>
            By default the endpoint accepts requests from any browser origin. To narrow that, list
            exact origins in the form&apos;s{" "}
            <strong className="text-foreground">Integration</strong> tab, one per line, such as{" "}
            <code className="font-mono text-xs">https://your-site.com</code>. HTTPS is required;
            plain HTTP is accepted only for localhost.
          </p>
          <p>
            A list is read-only context for browsers: requests that do not send an Origin header,
            such as server-side calls and curl, are not blocked by it. Use it to stop other sites
            from posting with a visitor&apos;s browser, not as authentication.
          </p>
        </DocProse>
        <Alert tone="warning" title="Add the exact origin">
          Do not include a path or a wildcard.{" "}
          <code className="font-mono text-xs">https://site.com</code> and{" "}
          <code className="font-mono text-xs">https://www.site.com</code> are different origins.
        </Alert>
      </DocSection>

      <DocSection id="ownership" title="Ownership and plan limits">
        <DocProse>
          <p>
            A form belongs to the workspace that created it. A client can only see a form after you
            invite them to that specific form; they never see the workspace or its other forms.
          </p>
        </DocProse>
        <div className="overflow-hidden rounded-xl border border-border">
          <table className="w-full text-left text-sm">
            <thead className="bg-surface-muted/60 text-[11px] tracking-[0.08em] text-foreground-muted uppercase">
              <tr>
                <th scope="col" className="px-4 py-2.5">
                  Plan
                </th>
                <th scope="col" className="px-4 py-2.5">
                  Active forms
                </th>
                <th scope="col" className="px-4 py-2.5">
                  Submissions / month
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-foreground-secondary">
              {PLAN_ORDER.map((key) => (
                <tr key={key}>
                  <td className="px-4 py-3 font-medium text-foreground">{PLANS[key].name}</td>
                  <td className="px-4 py-3">{formatLimit(PLANS[key].forms)}</td>
                  <td className="px-4 py-3">{formatLimit(PLANS[key].monthlyLeads)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <DocProse>
          <p>
            The limit is enforced on the server when a form is created or resumed, so the dashboard
            is never the only thing stopping a request. See{" "}
            <Link href="/pricing" className="font-medium text-accent hover:underline">
              plans and prices
            </Link>
            .
          </p>
        </DocProse>
      </DocSection>
    </DocPageLayout>
  );
}
