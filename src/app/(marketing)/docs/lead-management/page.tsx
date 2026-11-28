import { CodeBlock } from "@/components/ui/code-block";
import { DocPageLayout, DocProse, DocSection, DocSubHeading } from "@/components/docs/doc-page";
import { docMetadata } from "@/lib/docs/metadata";

export const metadata = docMetadata({
  title: "Lead management",
  description:
    "Turn submissions into a working pipeline: statuses, search, analytics and handing leads to a client.",
  path: "/docs/lead-management",
});

const statuses: [string, string][] = [
  ["new", "Unread. The default working queue."],
  ["read", "Seen, no decision yet."],
  ["contacted", "Someone replied or called."],
  ["qualified", "A real opportunity worth time."],
  ["converted", "Becoming or already a customer."],
  ["archived", "Spam, a duplicate or out of scope."],
];

export default function Page() {
  return (
    <DocPageLayout
      href="/docs/lead-management"
      title="Lead management"
      badge="Workflow"
      description="A submission is raw input. A lead is a submission someone decided something about. This page is about the second half."
    >
      <DocSection id="workflow" title="A status workflow that fits">
        <DocProse>
          <p>
            Statuses are deliberately few, so the pipeline means the same thing on every form. Pick
            the meaning once and use it everywhere; the{" "}
            <strong className="text-foreground">New</strong> count is only useful if{" "}
            <code className="font-mono text-xs">new</code> really means untouched.
          </p>
        </DocProse>
        <div className="overflow-hidden rounded-xl border border-border">
          <table className="w-full text-left text-sm">
            <thead className="bg-surface-muted/60 text-[11px] tracking-[0.08em] text-foreground-muted uppercase">
              <tr>
                <th scope="col" className="px-4 py-2.5">
                  Status
                </th>
                <th scope="col" className="px-4 py-2.5">
                  Use it when
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-foreground-secondary">
              {statuses.map(([status, meaning]) => (
                <tr key={status}>
                  <td className="px-4 py-3 font-mono text-xs text-foreground">{status}</td>
                  <td className="px-4 py-3">{meaning}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <DocProse>
          <p>
            A status change is a decision by a person. There are no automatic transitions, no rules
            engine and no scoring. Every change is recorded in the workspace audit log with the
            previous and new status.
          </p>
        </DocProse>
      </DocSection>

      <DocSection id="search" title="Search and filters">
        <DocProse>
          <p>
            The submissions list filters by form and by status, and searches the common lead keys:{" "}
            <code className="font-mono text-xs">name</code>,{" "}
            <code className="font-mono text-xs">email</code>,{" "}
            <code className="font-mono text-xs">phone</code>,{" "}
            <code className="font-mono text-xs">subject</code> and{" "}
            <code className="font-mono text-xs">message</code>. Matching is case-insensitive and
            partial.
          </p>
          <p>
            Those five names are why field naming matters. A field called{" "}
            <code className="font-mono text-xs">full_name</code> is stored and displayed, but the
            quick search will not match it. Filters change the view only; they never modify data.
          </p>
        </DocProse>
        <DocSubHeading>Searches that help</DocSubHeading>
        <DocProse>
          <ul className="flex flex-col gap-2">
            {[
              "A domain, such as @acme.com, to find everyone from one company.",
              "A status and a form together, to see one client's unread queue.",
              "A phrase from the message when you only remember the gist.",
            ].map((item) => (
              <li key={item} className="flex gap-2.5">
                <span
                  aria-hidden="true"
                  className="mt-1.5 size-1.5 shrink-0 rounded-full bg-accent"
                />
                {item}
              </li>
            ))}
          </ul>
        </DocProse>
      </DocSection>

      <DocSection id="analytics" title="Form analytics">
        <DocProse>
          <p>
            Each form has an analytics tab with a 7, 30 or 90 day range. It shows the total
            submissions in the window, how many are new, qualified or converted, a daily volume
            chart, a status breakdown and a comparison across your forms.
          </p>
          <p>
            These numbers come from the stored submissions themselves, so they always agree with the
            list. There is no separate analytics pipeline to drift out of sync.
          </p>
        </DocProse>
        <DocSubHeading>What the numbers cannot tell you</DocSubHeading>
        <DocProse>
          <p>
            A submission is only counted once it is stored. Views, form starts and abandoned forms
            happen on your site and are not visible to Formivo.
          </p>
        </DocProse>
      </DocSection>

      <DocSection id="inbox" title="Keeping the inbox useful">
        <DocProse>
          <p>
            Archive spam and duplicates instead of leaving them in{" "}
            <code className="font-mono text-xs">new</code>. Archived rows stay searchable and
            exportable; the list shows every status by default, so use the status filter to keep
            them out of your working view.
          </p>
          <p>
            If the same message arrives twice, the cause is usually a retry. Send an{" "}
            <code className="font-mono text-xs">Idempotency-Key</code> with retried requests so the
            second attempt returns the first submission instead of creating a new row.
          </p>
        </DocProse>
        <CodeBlock
          title="Idempotent retry"
          language="javascript"
          code={`await fetch(endpoint, {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "Idempotency-Key": submissionId,
  },
  body: JSON.stringify(values),
});`}
        />
      </DocSection>

      <DocSection id="handoff" title="Handing leads to a client">
        <DocProse>
          <p>
            When a client should work their own leads, invite them to that form from the form&apos;s
            client section. They get a read-only view of that form only.
          </p>
          <p>
            The handoff is intentionally asymmetric: you keep status control and every other form,
            and they see the submissions they need. Export a CSV first if the client needs the data
            in their own tool. Neither the status pipeline nor the client view sends emails, so
            agree on a check-in cadence instead of assuming a notification will arrive.
          </p>
          <p>
            Client seats are limited per plan; the{" "}
            <a href="/docs/client-portal" className="font-medium text-accent hover:underline">
              client portal
            </a>{" "}
            page lists the limits and how revocation works.
          </p>
        </DocProse>
      </DocSection>
    </DocPageLayout>
  );
}
