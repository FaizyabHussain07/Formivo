import { DocPageLayout, DocProse, DocSection, DocSubHeading } from "@/components/docs/doc-page";
import { docMetadata } from "@/lib/docs/metadata";

export const metadata = docMetadata({
  title: "Core concepts",
  description:
    "Workspaces, forms, endpoints, submissions, lead statuses and client views, and how ownership flows between them.",
  path: "/docs/core-concepts",
});

const objects: [string, string][] = [
  [
    "Workspace",
    "Owns every form, the usage counter and the billing plan. One per developer account.",
  ],
  ["Form", "A named endpoint with a status, an optional description and optional settings."],
  ["Endpoint", "The public URL submissions are POSTed to. It contains the form id."],
  ["Submission", "One accepted request: the values sent, plus context the server adds."],
  ["Client view", "A permission row that lets one client account read one form."],
];

export default function Page() {
  return (
    <DocPageLayout
      href="/docs/core-concepts"
      title="Core concepts"
      badge="Fundamentals"
      description="Six objects explain the whole product. Read this once and the rest of the documentation is details."
    >
      <DocSection id="model" title="The object model">
        <DocProse>
          <p>
            Ownership always flows in one direction: workspace → form → submission. A client view
            attaches a person to one form without changing that chain.
          </p>
        </DocProse>
        <div className="overflow-hidden rounded-xl border border-border">
          <table className="w-full text-left text-sm">
            <thead className="bg-surface-muted/60 text-[11px] tracking-[0.08em] text-foreground-muted uppercase">
              <tr>
                <th scope="col" className="px-4 py-2.5">
                  Object
                </th>
                <th scope="col" className="px-4 py-2.5">
                  What it is
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-foreground-secondary">
              {objects.map(([name, meaning]) => (
                <tr key={name}>
                  <td className="px-4 py-3 font-medium whitespace-nowrap text-foreground">
                    {name}
                  </td>
                  <td className="px-4 py-3">{meaning}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </DocSection>

      <DocSection id="workspaces" title="Workspaces">
        <DocProse>
          <p>
            Your account has one workspace. It is the unit that holds the plan, counts usage and
            contains every form. Team invitations are not part of the current release, so a
            workspace has a single developer account.
          </p>
          <p>
            You never send a workspace id with a submission. The server resolves the workspace from
            the form, which is why extra fields in a request cannot reassign ownership.
          </p>
        </DocProse>
      </DocSection>

      <DocSection id="forms" title="Forms and endpoints">
        <DocProse>
          <p>
            A form is a name, a status and one endpoint. Formivo does not ask you to declare fields
            first: the submission keys become the fields the dashboard shows. Name your HTML inputs
            the way you want to read them later.
          </p>
          <p>
            The endpoint carries a random form id. It is an address, not a secret — anyone can POST
            to it, and nobody can read from it. See{" "}
            <a href="/docs/forms" className="font-medium text-accent hover:underline">
              Create and configure a form
            </a>{" "}
            for the settings around it.
          </p>
        </DocProse>
      </DocSection>

      <DocSection id="submissions" title="Submissions and statuses">
        <DocProse>
          <p>
            A submission stores the accepted values exactly as sent, plus{" "}
            <code className="font-mono text-xs">metadata</code> (provenance you attach), timestamps
            and the source origin. The server sets the form, workspace and dates; they cannot be
            supplied by the caller.
          </p>
          <p>
            Every submission has one of six statuses: <code className="font-mono text-xs">new</code>
            , <code className="font-mono text-xs">read</code>,{" "}
            <code className="font-mono text-xs">contacted</code>,{" "}
            <code className="font-mono text-xs">qualified</code>,{" "}
            <code className="font-mono text-xs">converted</code> or{" "}
            <code className="font-mono text-xs">archived</code>. Nothing moves a status
            automatically.
          </p>
        </DocProse>
        <DocSubHeading>Rejected requests are not submissions</DocSubHeading>
        <DocProse>
          <p>
            A request that fails validation, is paused, exceeds a rate limit or the monthly quota
            leaves no row behind. The response status tells you which gate refused it.
          </p>
        </DocProse>
      </DocSection>

      <DocSection id="clients" title="Client views">
        <DocProse>
          <p>
            A client view is a permission row: one client account, one form, revocable at any time.
            Clients read submissions and cannot change statuses, delete leads or see any form you
            did not share.
          </p>
          <p>
            The number of distinct client accounts is capped by plan. See{" "}
            <a href="/docs/client-portal" className="font-medium text-accent hover:underline">
              client portal
            </a>
            .
          </p>
        </DocProse>
      </DocSection>

      <DocSection id="usage" title="Usage periods and limits">
        <DocProse>
          <p>
            Submissions are counted per workspace, not per form. On a paid plan the window follows
            the billing cycle, so subscribing on the 14th resets on the 14th. The Free plan uses the
            UTC calendar month.
          </p>
          <p>
            The limit is checked in the same database transaction as the insert, so a traffic spike
            cannot push a workspace past its allowance. When the allowance is used, the endpoint
            answers <code className="font-mono text-xs">409</code> until the next window; nothing is
            silently dropped. Current allowances are on{" "}
            <a href="/pricing" className="font-medium text-accent hover:underline">
              pricing
            </a>
            .
          </p>
        </DocProse>
      </DocSection>
    </DocPageLayout>
  );
}
