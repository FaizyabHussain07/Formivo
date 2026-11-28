import type { BlogPost } from "../types";

/**
 * Two additions to the November 2026 set: the endpoint explained from the wire up,
 * and a workflow for leads that belong to several clients. Every claim matches the
 * shipped behaviour; no benchmarks, adoption numbers or customer stories.
 */
export const leadOpsPosts: BlogPost[] = [
  {
    slug: "how-a-form-endpoint-works",
    title: "What actually happens when a form posts to an endpoint",
    seoTitle: "How a Form Endpoint Works: Request, Validation, Storage and Response",
    description:
      "Follow one submission from the browser to the database: what the endpoint accepts, which checks run in order, and what each response means.",
    category: "Fundamentals",
    tags: ["form endpoint", "http", "architecture", "fundamentals"],
    publishedAt: "2026-11-24",
    readingMinutes: 6,
    answer:
      "A form endpoint is a single POST URL. It identifies the form, checks status, limits, size and structure, stores the submission inside a transaction that also counts usage, then returns a status the browser or script can act on.",
    blocks: [
      {
        type: "p",
        text: "Most form tutorials stop at the action attribute. The interesting part starts after the browser sends the request: a useful endpoint has an order of operations, and every failure has a distinct status code.",
      },
      {
        type: "p",
        text: "Take a plain HTML form pointed at a Formivo endpoint. One submission touches five steps, in this order.",
      },
      { type: "h2", text: "1. The browser builds a request" },
      {
        type: "code",
        language: "html",
        title: "A form with four values and a redirect",
        code: `<form action="https://formivo.faizyab.me/api/f/YOUR_FORM_ID" method="POST">
  <input name="name" required />
  <input name="email" type="email" required />
  <textarea name="message"></textarea>
  <input type="hidden" name="page" value="/contact" />
  <input type="hidden" name="_redirect" value="https://your-site.com/thanks" />
  <button type="submit">Send</button>
</form>`,
      },
      {
        type: "p",
        text: 'The method matters. A form without method="POST" defaults to GET, and the endpoint answers 405 rather than storing anything. Form-encoded is the default Content-Type; JSON and multipart without files also work.',
      },
      { type: "h2", text: "2. The form is identified and checked" },
      {
        type: "p",
        text: "The path carries the form id. An unknown id returns 404, so a truncated copy-paste fails loudly and quickly. A paused form returns 409 even though the id is valid — the difference tells you whether to check the URL or the form's status.",
      },
      { type: "h2", text: "3. Abuse and size limits run before storage" },
      {
        type: "ol",
        items: [
          "Rate limits stop a single form, a single IP, or one IP hitting one form from flooding intake.",
          "The body is capped at 256 KB, 100 fields and five levels of nesting.",
          "The origin rule, when a form lists allowed domains, rejects browser requests from other sites.",
          "A filled honeypot field is accepted and discarded, so a bot learns nothing from the response.",
        ],
      },
      {
        type: "p",
        text: "These checks are deliberately cheap and happen before a row exists. Rejecting early is what keeps a public write endpoint from becoming a storage problem.",
      },
      { type: "h2", text: "4. Storage and usage commit together" },
      {
        type: "p",
        text: "The monthly allowance is checked in the same transaction that inserts the submission. Either the row and the usage counter both move, or neither does. That is why a traffic spike cannot push a workspace past its plan and why a request that hits the cap returns 409 with nothing stored.",
      },
      {
        type: "note",
        title: "Why the form id is public",
        text: "The id is an address, not a password. It allows writes only: the endpoint never lists submissions and never returns anyone else's. The protections that matter are status, limits, validation and origin rules.",
      },
      { type: "h2", text: "5. The response tells you what to do next" },
      {
        type: "code",
        language: "json",
        title: "JSON clients get the stored id",
        code: `{
  "success": true,
  "leadId": "9d1f2c4a-7b3e-4f1a-9c2d-1a2b3c4d5e6f",
  "message": "Submission received."
}`,
      },
      {
        type: "p",
        text: "An HTML form with _redirect sends the visitor to your thank-you page after success; without it, Formivo's own confirmation appears. A fetch-based form keeps the user on the page and decides what to show based on the status code.",
      },
      { type: "h2", text: "The shortest possible test" },
      {
        type: "code",
        language: "bash",
        title: "One request, one row",
        code: `curl -X POST "https://formivo.faizyab.me/api/f/YOUR_FORM_ID" \\
  -H "Content-Type: application/json" \\
  -H "Idempotency-Key: first-check" \\
  -d '{ "name": "Ada", "email": "ada@example.com" }'`,
      },
      {
        type: "p",
        text: "Open the form's submissions immediately afterwards. If nothing appears, the response code is the first clue: 404 for a wrong id, 409 for a paused form or exhausted quota, 429 for rate limiting, 4xx for a malformed body.",
      },
      {
        type: "p",
        text: "That is the whole contract. Once it is clear, the integration guides for HTML, React and Next.js are variations on the same four lines.",
      },
    ],
  },
  {
    slug: "manage-form-leads-for-multiple-clients",
    title: "Managing form leads across several client websites",
    seoTitle: "How to Manage Form Leads Across Multiple Client Websites",
    description:
      "A workflow for freelancers and agencies: one endpoint per site, one pipeline you control, read-only client access and a handoff that does not depend on forwarding email.",
    category: "Clients",
    tags: ["agencies", "freelancers", "clients", "workflow"],
    publishedAt: "2026-11-26",
    readingMinutes: 7,
    answer:
      "Give every client site its own form endpoint, keep the leads in one workspace you control, share only the relevant form with each client as a read-only view, and keep a single status workflow so nothing depends on forwarded email.",
    blocks: [
      {
        type: "p",
        text: "The first client site is easy: the form posts somewhere, the lead arrives, you reply. The fourth site is where the system shows its seams. Leads live in three inboxes, one client has the owner's address in a CC, and nobody can say whether the enquiry from Tuesday was answered.",
      },
      {
        type: "p",
        text: "This is not a tooling problem with a clever shortcut. It is an ownership problem. The fix is to make ownership explicit at each layer: the site, the endpoint, the pipeline and the client's view.",
      },
      { type: "h2", text: "One site, one endpoint" },
      {
        type: "p",
        text: "Create one form per client site, named after the site rather than the client's mood that week. The name is internal, so use the domain or project name you will recognise in six months. Each form gets its own endpoint and its own submission history.",
      },
      {
        type: "p",
        text: "Do not reuse one endpoint across sites to save a form slot. The submission rows become indistinguishable, the client view cannot be scoped, and a plan change that pauses one form takes down every site at once.",
      },
      { type: "h2", text: "Keep the pipeline in one place" },
      {
        type: "p",
        text: "Your workspace holds every form, so the submissions list is the one place where Tuesday's enquiries exist together. Filter by form to work one client, or leave the filter off to see the whole book.",
      },
      {
        type: "p",
        text: "Use the same six statuses everywhere: new, read, contacted, qualified, converted and archived. The names are boring on purpose. A shared vocabulary is what makes an archive count comparable across a web design project and a maintenance retainer.",
      },
      {
        type: "code",
        language: "text",
        title: "A weekly working view",
        code: `Form: acme-redesign
Status: new
→ work rows, set read or archived

Form: all forms
Status: qualified
→ follow-ups that need a proposal`,
      },
      { type: "h2", text: "Share the form, not the workspace" },
      {
        type: "p",
        text: "When a client wants to see their own leads, invite them to that form. They get a read-only view of the submissions for that form and nothing else: no other client's forms, no workspace settings, no billing.",
      },
      {
        type: "p",
        text: "Read-only is a feature, not a limitation. It keeps one person responsible for the pipeline and avoids two people moving the same lead into different statuses. If a client needs the data in their own tool, export a CSV on a paid plan.",
      },
      {
        type: "note",
        title: "Seats are per client account",
        text: "A client account uses one seat however many of your forms you share with it. The Free plan includes one, Lite three, Pro ten and Agency fifty. Revoking a form permission frees the seat for a different client.",
      },
      { type: "h2", text: "Do not build the handoff on email" },
      {
        type: "p",
        text: "Forwarding every submission to a client's inbox feels like a handoff, but it splits the record. The client replies from their inbox, the reply is not attached to the submission, and your copy of the thread is now partial.",
      },
      {
        type: "p",
        text: "Formivo does not send submission emails in the current release, which forces a better habit: give the client the dashboard view and agree on when you check in. The stored row stays the source of truth, and the status reflects a decision rather than a read receipt.",
      },
      { type: "h2", text: "A setup checklist" },
      {
        type: "ol",
        items: [
          "Create one form per site and name it after the site.",
          "Point the form at the endpoint and send one real test submission.",
          "Set the same six statuses as your default working vocabulary.",
          "Invite the client to that form only, then confirm what they can see.",
          "Decide the review rhythm: weekly for an active project, monthly for a retainer.",
          "Archive spam immediately so new means new.",
        ],
      },
      {
        type: "p",
        text: "None of this requires the client to learn a new tool. They open a link, sign in with the address you invited, and read their leads. You keep the pipeline, the export and the ability to revoke access when the engagement ends.",
      },
    ],
  },
];
