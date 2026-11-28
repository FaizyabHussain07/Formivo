import { DocPageLayout, DocProse, DocSection, DocSubHeading } from "@/components/docs/doc-page";
import { docMetadata } from "@/lib/docs/metadata";

export const metadata = docMetadata({
  title: "Security and privacy",
  description:
    "How Formivo scopes access: write-only endpoints, server-side authorization, row-level security, transport headers and the data that is stored.",
  path: "/docs/security",
});

export default function Page() {
  return (
    <DocPageLayout
      href="/docs/security"
      title="Security and privacy"
      badge="Reference"
      description="What protects form submissions, what the public endpoint can and cannot do, and what data Formivo keeps."
    >
      <DocSection id="endpoint" title="Write-only by design">
        <DocProse>
          <p>
            Every public endpoint accepts writes and returns nothing of value. There is no listing
            route, no read route and no way to fetch a submission through the form id. A form id is
            an address, not a credential, so treat it as public.
          </p>
          <p>
            Because the endpoint is open by design, every submission passes structural validation,
            database-backed rate limits, a per-form quota check and optional browser-origin rules.
            Those are the controls that make an open write path safe to expose.
          </p>
        </DocProse>
      </DocSection>

      <DocSection id="authorization" title="Authorization is server-side">
        <DocProse>
          <p>
            Reads are authorized on every request from the signed-in session. The workspace is
            derived from the account, then checked against the form that owns the submission. A
            modified form id, submission id or workspace id in a URL returns nothing.
          </p>
          <p>
            Client access is a permission row, checked per request rather than baked into a token.
            Revoking a client closes access immediately, including in a session that is already
            open. Client accounts cannot change statuses, invite anyone or reach billing.
          </p>
        </DocProse>
        <DocSubHeading>Frontend checks are not the control</DocSubHeading>
        <DocProse>
          <p>
            Hiding a button is a usability choice. Export, plan limits, client access and status
            changes are all re-checked on the server, so a crafted request cannot bypass them.
          </p>
        </DocProse>
      </DocSection>

      <DocSection id="database" title="Row-level security">
        <DocProse>
          <p>
            Row Level Security is enabled on the application tables. Policies scope forms to their
            owning workspace and submissions to the forms the caller may view. Roles, billing, usage
            and audit data are not writable from the browser at all.
          </p>
          <p>
            Roles live in a separate table with no write policy, so editing a profile cannot promote
            an account. The service role used by server code never reaches the client bundle.
          </p>
        </DocProse>
      </DocSection>

      <DocSection id="transport" title="Transport and headers">
        <DocProse>
          <p>
            Traffic is served over HTTPS with HSTS. Responses set a Content-Security-Policy,{" "}
            <code className="font-mono text-xs">X-Frame-Options</code>, a referrer policy,
            Permissions-Policy, COOP and <code className="font-mono text-xs">nosniff</code>.
          </p>
          <p>
            Authenticated pages are marked private and non-cacheable, so a shared cache cannot store
            a dashboard response and serve it to another account.
          </p>
        </DocProse>
      </DocSection>

      <DocSection id="data" title="What data is stored">
        <DocProse>
          <ul className="flex flex-col gap-2">
            {[
              "The submitted values exactly as sent, as JSON.",
              "Optional metadata you attach, kept separate from the submitted values.",
              "The source origin, timestamps and the form it belongs to.",
              "Your account email, the form settings you save and audit entries for actions such as status changes and invitations.",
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
        <DocSubHeading>What is not stored</DocSubHeading>
        <DocProse>
          <p>
            Files are not accepted, so no attachments are stored. Formivo does not read your site,
            and submission contents are not sent to marketing or analytics tools.
          </p>
        </DocProse>
        <DocSubHeading>Retention and deletion</DocSubHeading>
        <DocProse>
          <p>
            Submissions are retained while the workspace exists. To have data deleted, contact
            support; the records are removed from the active database and backups expire on their
            normal rotation schedule. The{" "}
            <a href="/privacy" className="font-medium text-accent hover:underline">
              privacy policy
            </a>{" "}
            is the authoritative statement.
          </p>
        </DocProse>
      </DocSection>

      <DocSection id="report" title="Reporting a problem">
        <DocProse>
          <p>
            If you find a vulnerability, email us before disclosing it publicly and include the
            smallest reproduction you can. Do not include real submission contents. We will confirm
            receipt and keep you updated until it is resolved.
          </p>
          <p>
            The marketing{" "}
            <a href="/security" className="font-medium text-accent hover:underline">
              security overview
            </a>{" "}
            covers the same controls in shorter form, and{" "}
            <a href="/contact" className="font-medium text-accent hover:underline">
              contact
            </a>{" "}
            is the fastest route.
          </p>
        </DocProse>
      </DocSection>
    </DocPageLayout>
  );
}
