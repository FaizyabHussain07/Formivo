# Architecture decisions

Status: approved decisions, in force for the rebuild.
Each entry records the choice, the reason, and what would change it.
Amend only with an explicit decision.

---

## ADR-01 Database: Neon PostgreSQL

**Decision.** Neon PostgreSQL, one project, one `public` schema for app data.
Region `aws-ap-southeast-1` (Singapore).

**Why.** Approved target. Branching supports preview environments and the spike.
Pooling is built in.

**Consequences.**

- Migrations run over the direct endpoint. Never through the pooler.
- The pooled endpoint is PgBouncer in transaction mode. See ADR-03.
- Region cannot change after project creation. It is set once.

---

## ADR-02 Authentication: Neon Managed Auth (Better Auth)

**Decision.** Neon Managed Auth. Phase 1 supports email and password only.

**Why.** Approved target. It handles sessions, verification and reset without an
auth server we must run.

**Verified in the spike** (see `docs/formivo-spike-results.md`):

- `neon_auth.user.id` is `uuid`. It equals the JWT `sub`.
- Register, sign in, session, sign out, change password all work over HTTP.
- Password reset request is accepted. Verification code request is accepted.
- Google sign-in starts and returns a redirect URL.

**Limits, all confirmed or documented:**

- `resetPasswordForEmail` is not fully supported. Use the copied Better Auth UI
  views, restyled. Fallback: reset by email OTP.
- No self-service email change and no way to add a password to a Google-only account.
- Every request needs an `Origin` header. A missing origin is a hard 403.
- Sessions are database reads on every check. There is no cookie cache.

**What would change it.** A blocking defect in the supported reset UI, or a
requirement that Managed Auth cannot meet (for example, real custom email
templates inside the console).

---

## ADR-03 Tenant isolation: restricted role plus RLS, context per transaction

**Decision.** Option C, hybrid.

- `formivo_app` role: login, no ownership, no `BYPASSRLS`, no inheritance.
- RLS on every tenant table.
- Context set only with `set_config('app.user_id', ..., true)` inside a transaction.
- One exported helper, `withTenant`, is the only way to query tenant data.
- Four narrow exception paths: public intake, rate limit, invitation acceptance,
  worker/webhook lookups. Each is a `SECURITY DEFINER` function with a fixed
  `search_path`, or a second role with `SELECT` on two tables.
- A second role, `formivo_worker`, for cron and webhooks.

**Why.** One missing `WHERE workspace_id` must not leak another workspace's data.
A restricted role alone does not defend against that. RLS alone does not stop
DDL or a bulk delete.

**Proven in the spike:** cross-tenant read blocked, no-context query returns zero
rows, one pooled connection with `max: 1` shows no crossover, client scope and
revocation work, public intake works with no tenant context, plan cap enforced,
app role denied on `neon_auth`, and a plain `SET` leak demonstrated on purpose.

**Rules that follow.**

- Never a plain `SET` or `set_config(..., false)` for tenant context.
- Never `FORCE ROW LEVEL SECURITY` as the only defence. Keep ownership separate.
- Every table with `workspace_id` needs a policy in the same migration.
- `audit_logs` and `rate_limit_buckets` are not granted to the app role.

---

## ADR-04 Identity columns are `uuid`, and no foreign key into `neon_auth`

**Decision.** Every auth-user column in app tables is `uuid`.
The FK target is `public.profiles(user_id)`, never `neon_auth.user`.

**Why.** The id is a uuid, verified. `profiles` is ours, so we control deletion
order. Managed Auth can change its schema, and a FK into it would block a branch
restore and make an auth operation delete business data.

**Verified:** deleting the auth user left the `profiles` row in place. There is no
cascade, so app data deletion must be explicit.

---

## ADR-05 Account deletion: app data first, then the Neon API

**Decision.** Server action calls `delete_account_data(user_id)`, records the
request, then calls `DELETE /projects/{id}/branches/{id}/auth/users/{uid}` with a
server-only, project-scoped `NEON_API_KEY`. Retry from cron. Weekly orphan sweep.

**Why.** There is no delete method in the Admin plugin. The API endpoint is the
documented path. It is beta, so it gets safeguards.

**Verified:** the call returns 204, the auth row is gone, the app row remains.

**Rules.**

- Key is project-scoped, server-only, rotated on a schedule.
- Never send the key to the browser.
- Keep the retry table and the orphan sweep even after the flow is stable.

---

## ADR-06 Google sign-in (replaced, Phase 9B)

**Was.** Phase 1 shipped email and password only. Google was off because account
linking was not documented and neither direction was tested.

**Now.** Google is implemented through Managed Auth with the owner's own Google
OAuth client on `main`. Better Auth links accounts only when the provider confirms
the email as verified, which Google does. A Google-first account has no password,
so password sign-in starts with the password reset flow, which goes to the verified
address. No custom linking code exists.

**Still open.** The Google consent screen and both linking directions need a real
Google account in a browser. Until that pass is done, treat Google as beta. See
`docs/google-auth.md`.

---

## ADR-07 Email: Resend for app mail, Neon webhooks for auth mail

**Decision.** Resend sends every app email. Auth mail goes through the Neon Auth
webhook (`send.otp`, `send.magic_link`), verified with the Ed25519 JWS public key.
No second SMTP provider for auth.

**Why.** One mail brand, one delivery log, one place to debug.

**Rules.**

- Verify the webhook signature before using the payload.
- Replay guard on a body hash, because the payload has no event id.
- Never log a code, a link or a token. `email_log` stores the recipient only.

---

## ADR-08 Billing: Polar, four plans, `plan_key` includes `light`

**Decision.** Polar, plans `free`, `light`, `pro`, `agency`, monthly and yearly.
`subscriptions.plan_key` keeps the `light` value in its check constraint.

**Pricing.** Lite $9/$90, Pro $19/$190, Agency $49/$490.

**Why.** Approved. Existing Polar account already holds the six products.

**Rules.** Webhook signature verified, events deduplicated in `webhook_events`,
no live charge without approval. Sandbox first.

---

## ADR-09 Analytics: PostHog and Google Analytics

**Decision.** PostHog for product events, GA4 for traffic. Both from the browser,
with a small typed event helper. No personal data in event properties.

**Why.** Approved. Gives activation and conversion funnels without a data team.

---

## ADR-10 Hosting: Vercel, one site

**Decision.** Vercel. One production domain, one preview wildcard. No separate
frontend host.

**Why.** The auth session is an HTTP-only cookie. It must be same-site with the
app. Cloudflare is out of scope for this rebuild.

---

## ADR-11 Legacy Supabase: keep, do not migrate, do not delete

**Decision.** Clean rebuild. No auth account migration. Back up the old data,
announce, retain, and delete only with explicit approval.

**Why.** Old password hashes and sessions cannot move to Managed Auth cleanly.
A silent migration would create duplicate accounts and lost forms.
