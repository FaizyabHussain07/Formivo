import { CodeBlock } from "@/components/ui/code-block";
import { DocPageLayout, DocProse, DocSection, DocSubHeading } from "@/components/docs/doc-page";
import { docMetadata } from "@/lib/docs/metadata";
import { PLANS, PLAN_ORDER, formatLimit } from "@/lib/billing/plans";

export const metadata = docMetadata({
  title: "Submissions",
  description:
    "How submissions are stored, the six lead statuses, how to find one, CSV export and per-plan limits.",
  path: "/docs/submissions",
});

const statuses: [string, string][] = [
  ["new", "Stored and not opened yet. New rows are the default working queue."],
  ["read", "Opened and acknowledged, with no decision made."],
  ["contacted", "Someone reached out to the lead."],
  ["qualified", "A real opportunity, worth following up."],
  ["converted", "Became a customer or a signed engagement."],
  ["archived", "Closed, irrelevant or spam."],
];

const shape = `{
  "id": "9d1f2c4a-7b3e-4f1a-9c2d-1a2b3c4d5e6f",
  "form_id": "3f8c1a2b-...",
  "status": "new",
  "data": {
    "name": "Ada Lovelace",
    "email": "ada@example.com",
    "message": "Please call me back."
  },
  "metadata": { "page": "/contact", "campaign": "spring" },
  "created_at": "2026-11-07T09:14:22.000Z"
}`;

export default function Page() {
  return (
    <DocPageLayout
      href="/docs/submissions"
      title="Submissions"
      badge="Dashboard"
      description="Every accepted request becomes one row. This page covers what is stored, how statuses work, and what each plan lets you do with the data."
    >
      <DocSection id="stored" title="What is stored">
        <DocProse>
          <p>
            A submission is your form values plus the context the server adds. Your field names are
            kept exactly as sent, which is why naming fields well in the HTML matters.
          </p>
        </DocProse>
        <CodeBlock title="Submission shape" language="json" code={shape} />
        <DocProse>
          <p>
            Workspace, form and timestamps are set by the server. A request cannot claim a different
            owner by sending extra fields.
          </p>
        </DocProse>
      </DocSection>

      <DocSection id="statuses" title="Lead statuses">
        <div className="overflow-hidden rounded-xl border border-border">
          <table className="w-full text-left text-sm">
            <thead className="bg-surface-muted/60 text-[11px] tracking-[0.08em] text-foreground-muted uppercase">
              <tr>
                <th scope="col" className="px-4 py-2.5">
                  Status
                </th>
                <th scope="col" className="px-4 py-2.5">
                  Meaning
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
            Status changes are yours. Nothing moves a lead automatically, so the queue always
            reflects a decision a person made.
          </p>
        </DocProse>
      </DocSection>

      <DocSection id="finding" title="Finding a submission">
        <DocProse>
          <p>
            Filter the list by form, status and date. Opening a row shows the full payload, the page
            it came from when a <code className="font-mono text-xs">metadata</code> field was sent,
            and the exact time it arrived.
          </p>
          <DocSubHeading>Notifications</DocSubHeading>
          <p>
            Formivo stores submissions in the dashboard; it does not send submission emails yet. A
            form can save a notification address, but the dashboard is the delivery channel and the
            source of truth. Nothing is lost if you never open an inbox.
          </p>
        </DocProse>
      </DocSection>

      <DocSection id="export" title="CSV export">
        <DocProse>
          <p>
            Export is a paid capability and is enforced on the server: a request from a Free plan
            workspace is refused even if the button is reachable. Lite, Pro and Agency exports
            include the submission values, status and timestamp.
          </p>
          <p>
            Exports are generated per request and are never cached, so a shared link cannot leak
            data later.
          </p>
        </DocProse>
      </DocSection>

      <DocSection id="limits" title="Limits per plan">
        <div className="overflow-hidden rounded-xl border border-border">
          <table className="w-full text-left text-sm">
            <thead className="bg-surface-muted/60 text-[11px] tracking-[0.08em] text-foreground-muted uppercase">
              <tr>
                <th scope="col" className="px-4 py-2.5">
                  Plan
                </th>
                <th scope="col" className="px-4 py-2.5">
                  Submissions / month
                </th>
                <th scope="col" className="px-4 py-2.5">
                  Active forms
                </th>
                <th scope="col" className="px-4 py-2.5">
                  Client views
                </th>
                <th scope="col" className="px-4 py-2.5">
                  CSV export
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-foreground-secondary">
              {PLAN_ORDER.map((key) => {
                const plan = PLANS[key];
                return (
                  <tr key={key}>
                    <td className="px-4 py-3 font-medium text-foreground">{plan.name}</td>
                    <td className="px-4 py-3">{formatLimit(plan.monthlyLeads)}</td>
                    <td className="px-4 py-3">{formatLimit(plan.forms)}</td>
                    <td className="px-4 py-3">{formatLimit(plan.viewers)}</td>
                    <td className="px-4 py-3">{plan.canExportSubmissions ? "Yes" : "No"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <DocProse>
          <p>
            When the monthly allowance is used, the endpoint returns{" "}
            <code className="font-mono text-xs">409</code> until the next period starts or the plan
            changes. Nothing is silently dropped.
          </p>
        </DocProse>
      </DocSection>
    </DocPageLayout>
  );
}
