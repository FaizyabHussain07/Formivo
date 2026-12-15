# Phase 9 plan: Google auth, email automation, notifications

Status: 9A and 9C are built and tested. 9B, 9D, 9E and 9F are planned. No
marketing email was sent, and Google sign-in is still off.

## Where the app runs

| Item                | Value                                                                                                                                              |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Neon project in use | `formivo` — `dry-unit-89308615`                                                                                                                    |
| Branches            | `dev` (`br-blue-river-bi7pod5w`), `main` (`br-ancient-mud-bi41iro7`)                                                                               |
| Region              | `aws-ap-southeast-1`                                                                                                                               |
| Mistaken project    | `formivo-spike` — `rough-poetry-45766077`. Created for the Phase 0 spike. Delete it in the Neon dashboard. The `spike/` folder is already deleted. |

## 9A. Schema

New migration `011_notifications.sql`:

| Table                          | Purpose                                                                      | RLS                           |
| ------------------------------ | ---------------------------------------------------------------------------- | ----------------------------- |
| `notification_preferences`     | Per user: email on/off, per-form email on/off, push on/off, marketing on/off | own row only                  |
| `notifications`                | In-app notices: submission, billing, invitation                              | own rows only                 |
| `push_subscriptions`           | Endpoint, keys, user agent, created/last-seen                                | own rows only                 |
| `email_preferences`            | Marketing consent, unsubscribe token hash, consent date and source           | own row only                  |
| `email_suppressions`           | Bounced, complained, unsubscribed addresses                                  | no policies: owner connection |
| `email_campaigns`              | Campaign definition, subject, template, audience rule, status                | admin only                    |
| `email_campaign_sends`         | One row per recipient and campaign                                           | admin only                    |
| `email_automation_enrollments` | User, sequence key, step, due time, status, stop reason                      | owner read only               |
| `scheduled_jobs`               | Durable job queue: kind, payload, run_at, attempts, locked_until             | no policies: owner connection |

Rules:

- Every UUID user reference points at `profiles.user_id`. No foreign key into `neon_auth`.
- All tenant tables get a policy. `app.can_view_profile`, `app.has_form_access` and
  `app.is_workspace_member` are reused so a client never sees another client's rows.
- Idempotency: unique index on `notifications (user_id, kind, source_id)` and on
  `email_automation_enrollments (user_id, sequence_key, step)`. A job runs once even
  when the scheduler fires twice.
- No OAuth secret, API key or VAPID private key is ever stored in a table.

### 9A done

- `db/migrations/011_notifications.sql` adds `notification_preferences`,
  `form_notification_settings`, `notifications`, `email_suppressions`,
  `email_campaigns`, `email_campaign_sends`, `email_automation_enrollments` and
  `scheduled_jobs`, plus four functions and their grants.
- Applied to `dev` and `main`.
- `tests/db/notifications.test.ts` covers fan-out, idempotency, own-row reads and
  writes, suppression, the email context and job claiming (8 tests).

### 9C done

- A saved submission fans out through `public.create_submission_notifications`.
  The owner, workspace members and live clients get one in-app row each, and one
  email job each, both deduplicated.
- `/notifications` (developer) and `/client/notifications` show the list, the
  unread count, mark one read and mark all read.
- Settings on both sides hold email, per-form and marketing preferences.
- `/api/cron/notifications` sends due emails with `CRON_SECRET`, 20 per call.
- `/api/notifications` serves the list and the read actions for the browser.
- A real submission on the `dev` build produced two notifications with the right
  links and two queued email jobs. The test rows were deleted afterwards.
- Email sending itself is not verified: no Resend test email was sent.

## 9B. Google authentication (built, consent screen untested)

Done: the button on login and signup, the proxy call, `/auth/google`, the
provider-verified email function (migration 012), and the configuration check.
See `docs/google-auth.md`. Still open: the Google consent click-through and the
account-linking pass, which need a real Google account.

- Use Neon Managed Auth's Google provider. No separate auth server.
- Add the production origin `https://formivo.faizyab.me` and the local origins to the
  trusted domains of each branch. Google fails with 403 without this.
- Production needs an own Google OAuth client (project, consent screen, callback
  `{NEON_AUTH_BASE_URL}/callback/google`). Shared development credentials must not be
  used in production. The client id and secret are set in the Neon dashboard, never in
  this repository and never in browser code.
- UI: one "Continue with Google" button on sign-in and sign-up, same brand marks as the
  rest of the auth shell, clear error states, and a loading state during the redirect.
- Roles are unchanged: one account table, one session. A developer or a client is
  decided by `account_roles` and workspace membership, never by the sign-in method.
- Account linking tests before enable: Google then password, password then Google, same
  email, different email, unverified email. The rule is that an existing account is
  linked only when Neon Managed Auth verifies the email on both sides. If the provider
  links by email without proof, Google login is turned off and this doc is updated.
- ADR-06 ("no Google in this phase") is replaced by this section. That decision change
  needs the owner's approval before the provider is switched on.

## 9C. Transactional email and in-app notifications

- Trigger after `record_submission` commits. One job row per submission.
- Recipients: workspace owner, workspace members with permission, and clients with a
  live `form_client_permissions` row who enabled email. Each recipient is checked
  against `has_form_access` again at send time.
- Email content: form name, local time of receipt, short summary of the fields, a link
  to the developer dashboard or the client portal. The recipient sees their own name.
- `email_log` gains `notification_id` and `dedupe_key`. The unique index on
  `dedupe_key` stops a retry from sending twice.
- Resend bounce and complaint webhooks write to `email_suppressions`.
- In-app notification center on `/dashboard/notifications` and `/client/notifications`:
  unread count, list, mark one read, mark all read, links to the submission.

## 9D. Real-time updates (done, 2026-12-13)

Neon Realtime is on for `dev` and `main`. The developer page `/live` shows a
workspace-scoped feed from `public.live_activity`. The server seals the query, the
browser subscribes with `@neon/realtime-react`, and a renewal route hands out a new
sealed query before it expires. Migration 013. Proven with a real insert: the
subscriber received the new row.

Next: replace the 15-second notification polling with a live query, then remove
the polling.

- Chosen design: the server writes a `notifications` row and calls
  `pg_notify('formivo_events', ...)`. An authenticated SSE endpoint
  `/api/events` listens on a dedicated connection and forwards only the current
  user's events. The browser updates the badge and, on a submissions page, prepends
  the new row.
- Fallback: the same endpoint sends a heartbeat every 25 seconds, and the page also
  refetches on focus. A closed stream never breaks the page.
- Security: the stream takes the user id from the session cookie only. The Postgres
  channel carries no submission content, only `{userId, formId, submissionId}`.
- Limits: one pool connection per open stream is not acceptable on Vercel. The listener
  uses one shared connection per server instance and fans out in memory. Document that
  this caps a warm instance at roughly 200 streams, and that the polling fallback covers
  the rest.
- Simpler alternative if SSE proves fragile on Vercel: a 15 second poll of
  `/api/notifications/count`. Also acceptable and easier to scale.

## 9E. Web push

- Library `web-push`. VAPID keys generated once with `npx web-push generate-vapid-keys`
  and stored as server-only environment variables. The public key goes to the browser.
- Service worker at `public/sw.js`, registered only after the user presses "Enable
  browser notifications". No automatic permission prompt on load.
- `push_subscriptions` stores endpoint and keys per user and device. A 404 or 410 from
  the push service deletes the row.
- Email and in-app notifications do not depend on push. A refused permission changes
  nothing else.

## 9F. Marketing automation

- Queue: `scheduled_jobs`, claimed with `for update skip locked`, so a retry or a second
  worker cannot run the same job twice.
- Scheduler: Vercel Cron calls `/api/cron/marketing` and `/api/cron/email` every 10
  minutes with `CRON_SECRET`. No timer lives in the app process.
- Sequences: welcome (on verified signup), day 1 and day 2 follow-ups, weekly digest.
- Eligibility is checked at send time, not at enrollment: marketing consent on, not
  suppressed, not activated (no form and no submission), and inside the frequency cap.
  An activation, an unsubscribe, or a bounce stops the sequence.
- Every template ships HTML and plain text, with an unsubscribe link signed by HMAC.
  Transactional and security email is never blocked by a marketing unsubscribe.
- Campaigns are built as drafts with status `draft`. A `MARKETING_ENABLED` switch,
  default off, gates every send. Turning it on is the owner's approval step.
- Personalization uses only stored facts: display name, role, onboarding step, form
  count, submission count, plan. No invented results, testimonials or statistics.

## 9G. Tests and acceptance

- DB tests for every new policy: a client cannot read another client's notification, a
  member without permission cannot read a submission notice, an unsubscribed user is
  skipped, a duplicate job makes one email.
- Unit tests for eligibility, frequency cap, template rendering and unsubscribe token.
- Manual checks with Resend test mode: one welcome email, one notification email, one
  marketing email to a test address only.
- The 15 acceptance scenarios in the requirements map to a checklist in this doc and in
  `docs/implementation-progress.md`.

## Decisions needed before code

1. Google OAuth: own Google Cloud client for production, added in the Neon dashboard.
2. Resend: confirm the sending domain and the marketing address, for example
   `product@formivo.faizyab.me`.
3. Approval to switch the Google provider on and to send any real email.
