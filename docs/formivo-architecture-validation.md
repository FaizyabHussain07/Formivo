# Formivo architecture validation

Status: draft for approval. No application code was changed.
Date: 11 December 2026.
Scope: validates the decisions in `docs/formivo-rebuild-blueprint.md`.
It does not repeat the blueprint. It tests the open questions.

---

## 0. How this report was made

### 0.1 Method

1. I read the blueprint and the current repository.
2. I checked the official Neon and Better Auth documentation for each item.
3. I checked what integrations this environment can use.
4. I looked for a safe, isolated Neon environment to run a live test.

### 0.2 What was verified

- Everything in this report marked **Verified** comes from current official documentation, read on 11 December 2026.
- The page URLs are in section 9.

### 0.3 What was not verified

- **No live test was run.** This checkout has no Neon credentials.
  - `.env.local` has Supabase, Resend and Polar keys only.
  - There is no `NEON_API_KEY`, no `NEON_AUTH_BASE_URL`, no `DATABASE_URL` for Neon.
  - The Neon CLI is not installed.
- I did not create a Neon project. That needs your account and your approval.
- No user data, no production system and no existing record was read, changed or deleted.

**Rule for this report:** I do not say a feature works unless the documentation states it or a test showed it.
Each item is classified as one of these:

| Label           | Meaning                                                                                         |
| --------------- | ----------------------------------------------------------------------------------------------- |
| **Verified**    | Official documentation states it, or a test showed it.                                          |
| **Limited**     | It works, but with a documented gap or a condition.                                             |
| **Config**      | It works after a setting or credential is added.                                                |
| **Unconfirmed** | No official statement, or the documentation is silent or contradictory. Treat as not available. |

---

## 1. Decision 1 — Neon Managed Auth

### 1.1 Summary of the ten items

| #   | Item                                     | Class           | Short answer                                                                                        |
| --- | ---------------------------------------- | --------------- | --------------------------------------------------------------------------------------------------- |
| 1   | Email/password register and login        | **Verified**    | `signUp.email`, `signIn.email`. Standard flow.                                                      |
| 2   | Google social login                      | **Verified**    | `signIn.social({ provider: 'google' })`.                                                            |
| 3   | Google production credentials            | **Config**      | Own Google OAuth app. Shared Neon keys are development only.                                        |
| 4   | Email verification through Resend        | **Verified**    | `send.otp` webhook, signed. Resend sends the mail.                                                  |
| 5   | Password reset, custom branded           | **Limited**     | Works. `resetPasswordForEmail` is "not fully supported". Branded pages need the UI component route. |
| 6   | Session management and logout            | **Verified**    | Cookie session, `signOut`, list and revoke sessions.                                                |
| 7   | Account deletion                         | **Limited**     | Not in the Admin plugin. Neon API `DELETE` works, requires an API key.                              |
| 8   | Google user later uses email/password    | **Unconfirmed** | No documented way to add a password to an OAuth-only user.                                          |
| 9   | User ID format and stability             | **Verified**    | `uuid`, equal to the JWT `sub` claim. Stable per user, per branch.                                  |
| 10  | App records when an auth user is deleted | **Verified**    | Nothing happens. No cascade. The app must delete its own rows.                                      |

### 1.2 Item 1 — Email and password

**Verified.**

- Enable "Sign-in with Email" on the branch.
- The SDK calls are `signUp.email({ email, password, name })` and `signIn.email({ email, password })`.
- Passwords are limited to 128 characters. Longer passwords fail with `400 PASSWORD_TOO_LONG`.
- Sign-up can require email verification. This is off by default.
- The client is the Neon wrapper `@neon/auth`. It is not a drop-in for bare `better-auth/client`. Stay on the wrapper while auth is managed.

Effect on Formivo: the blueprint flow A and B hold, with one change.
Set the password rule to **8 to 72 characters** on the client, and never send more than 128 to the API.

### 1.3 Item 2 — Google sign-in

**Verified.** Supported through `signIn.social`.

- Supported providers are exactly: Google, GitHub, Vercel, Microsoft, Apple, Discord.
- Generic OAuth and OIDC providers are not supported.
- Google is enabled by default with Neon's shared credentials.
- `callbackURL` is where the user lands after the flow. It must be on a trusted domain.

**Limitation:** the Managed client does not accept a `plugins` option. You cannot change account-linking settings in code.
Those settings are in the Neon console or the Neon API only. See item 8.

### 1.4 Item 3 — Google production credentials

**Config.** These steps are required before launch:

1. Create a Google OAuth client of type **Web application** in Google Cloud Console.
2. Add the authorized redirect URI:
   `https://<your-auth-base-url>/neondb/auth/callback/google`
   Use the exact value from **Auth base URL** in the Neon console for that branch. Do not build it by hand.
3. Add authorized JavaScript origins for the app: `https://formivo.<your-domain>` and `http://localhost:3000` for local work.
4. In Neon, open **Settings → Auth → OAuth providers → Google**. Remove the shared Keys entry, then add your own client ID and secret.
   The console cannot switch from shared to own in place. The CLI can:
   `neon neon-auth oauth-provider update --provider-id google --oauth-client-id ... --oauth-client-secret ...`
5. Add the app origin to **trusted domains**.
6. Fill in the Google **OAuth consent screen**: app name, support email, authorized domain.
7. Publish the consent screen. In **Testing** status only listed test users can sign in.
8. Google verification is needed for a public app. It takes a few business days.

**Known trap:** Google shows "Continue to `<neon-auth-host>`" on the consent screen, because the redirect host is Neon's.
Your app name appears only after the branding fields are filled and the screen is published.
This is cosmetic. It cannot be changed while auth is managed.

### 1.5 Item 4 — Email verification through Resend

**Verified.**

- Two events: `send.otp` (code) and `send.magic_link` (link, and password reset link).
- The webhook payload is signed with an Ed25519 detached JWS. Verify the signature before you trust the payload.
- Webhooks need a public HTTPS URL. Local testing needs a tunnel such as ngrok.
- No dashboard templates. The webhook is the only way to send branded mail.
- Code verification works with the shared Neon mailer. **Link verification needs a custom email provider.**
- Codes and links expire after 15 minutes.

**Decision:** use a **code**, sent from the Resend webhook. This avoids a second mail provider and one dependency.
Set `require_email_verification` and `auto_sign_in_after_verification` per the blueprint.

**Config needed:**

- Add `RESEND_API_KEY` and a verified sending domain to the Formivo app. Already present.
- Register the webhook in Neon with the signing public key. Store the key as `NEON_AUTH_WEBHOOK_PUBLIC_KEY`.
- Add a replay guard. The webhook has no documented event id, so use a hash of the body plus a short time window.

### 1.6 Item 5 — Password reset

**Limited. This is the most important finding.**

What the documentation says:

- Password reset is available when email sign-in is on. It sends a **verification link**.
- The SDK method `resetPasswordForEmail` is "**not fully supported yet**". The docs say to use the UI components.
- The supported path is the Better Auth UI package:
  `npx shadcn@latest add @better-auth-ui/auth`.
  This adds `forgot-password`, `reset-link-sent` and `reset-password` views.
- Those components are **copied into your repository**. The docs say: "The copied components are yours to edit."
- So a Formivo-branded reset **is** possible: copy the components, restyle them, keep the underlying calls.
- The reset link opens your own page. The email itself comes from the `send.magic_link` webhook, so it uses your Resend template and your branding.
- Reset links expire after 1 hour.
- `revoke_sessions_on_password_reset` signs the user out of every session after a reset. It is off by default. Turn it on per branch.
- `changePassword({ currentPassword, newPassword, revokeOtherSessions: true })` works for a signed-in user.

What this means for Formivo:

| Requirement                             | Result                                                                     |
| --------------------------------------- | -------------------------------------------------------------------------- |
| User asks for a reset on a Formivo page | **Yes.** `/forgot-password`.                                               |
| Email looks like Formivo                | **Yes.** Resend webhook template.                                          |
| Reset page looks like Formivo           | **Yes, with work.** Use the copied UI component, restyle it.               |
| Fully hand-written form calling the SDK | **No.** `resetPasswordForEmail` is not fully supported. Do not build this. |
| Sign out other devices after reset      | **Yes.** Per-branch setting.                                               |

**Trade-off:** one part of the reset UI is Better Auth UI code that we restyle, not a form we write from scratch.
Cost: a dependency on `@better-auth-ui/react` and shadcn components, and a re-check when Neon upgrades Better Auth.
Benefit: it is the documented path. A hand-rolled form would depend on an unsupported SDK method.

**Alternative if restyling is not acceptable:** self-hosted Better Auth in a Next.js route. Full control of every form.
Cost: you run and upgrade the auth server, apply schema migrations yourself, and lose the managed branching. Not recommended for this phase.

**Also supported:** reset by email OTP (`forgetPassword.emailOtp`), if you prefer a code to a link.
This works with the code path you already use for verification. It is a good fallback if the link flow fails in the spike.

### 1.7 Item 6 — Sessions and logout

**Verified.**

- The session is an HTTP-only cookie set by the auth handler at `app/api/auth/[...path]/route.ts`.
- `signOut()` ends the session.
- `getSession()` checks the session. Managed Auth does not use a cookie cache or a second session store: **every check reads the database.** Good for revocation, small cost per request.
- The Admin plugin can list and revoke sessions for a user: `listUserSessions`, `revokeUserSession`, `revokeUserSessions`.
- Admin operations need an authenticated session with an HTTP-only cookie. They must run on the same site that can send that cookie.
- Session lifetime is a branch setting. Record the chosen values in `docs/configuration.md`.

**Limitation:** all app and auth traffic must be on one site. A separate frontend domain cannot share the cookie. Vercel with one production domain and one preview wildcard satisfies this.

### 1.8 Item 7 — Account deletion

**Limited. This is the second important finding.**

What exists:

| Path                                                                     | Exists             | Needs          | Fits a user-facing "delete my account" button |
| ------------------------------------------------------------------------ | ------------------ | -------------- | --------------------------------------------- |
| Admin plugin `removeUser`                                                | **No**             | —              | —                                             |
| Admin plugin: ban, sessions, impersonate, set password, update user      | Yes                | Admin session  | No                                            |
| Neon API `DELETE /projects/{id}/branches/{id}/auth/users/{auth_user_id}` | Yes, beta          | `NEON_API_KEY` | Yes, from a server action                     |
| Neon CLI `neon neon-auth user delete <id>`                               | Yes                | CLI auth       | No, not at runtime                            |
| In-app self-service "delete account" SDK method                          | **Not documented** | —              | —                                             |

The Admin plugin documentation lists: create user, list users, set role, set password, update details, ban, unban, list sessions, revoke session, revoke all sessions, impersonate, stop impersonating.
**There is no delete method in the documented set.** I will not claim one exists.

What this means:

- Formivo can offer account deletion. The server action deletes app rows, then calls the Neon API to delete the auth user.
- Cost 1: you must hold a Neon API key in the server environment. That key can do much more than delete a user. It is a high-value secret.
- Cost 2: the API endpoint is marked **beta**. Its behaviour can change.
- Cost 3: the two steps are not one transaction. A failure between them leaves an orphan auth user, or an orphan set of app rows. The blueprint already orders this correctly (app first, auth second). Add a retry record.
- Cost 4: the documentation says the call "removes the user record from `neon_auth.users_sync`". That table name does not match the rest of the docs, which use `neon_auth.user`. Treat the exact effect as **unconfirmed** until the spike.

**Mitigations, all recommended:**

1. Keep the API key server-only. Never expose it to the browser.
2. Use a dedicated Neon API key with the least scope available, for this project only. Rotate it on a schedule.
3. Write the deletion request to a `deletion_requests` table before the auth call. Retry from a cron job.
4. Confirm after the call: `SELECT 1 FROM neon_auth.user WHERE id = $1` must return no row.
5. Add a weekly orphan sweep: profiles whose `user_id` is not in `neon_auth.user` get their app data deleted.

**Alternative if a beta endpoint with a project-wide key is not acceptable:** self-hosted Better Auth with the Admin plugin, or Supabase-style direct database deletion of the user row.
Cost: you own the auth server and its schema migrations. That is a bigger change than the beta endpoint.
**My recommendation: accept the beta endpoint, with mitigations 1 to 5.**

### 1.9 Item 8 — Google first, then email/password

**Unconfirmed. Do not promise this to users.**

What the documentation states:

- `updateUser()` can change the name only. **Email and password changes are not supported.**
- There is no self-service "set a password" method for an account created with Google. `admin.setUserPassword` exists but needs an admin session.
- Better Auth links an OAuth identity to an existing user with the same email only when the conditions for implicit linking hold. In Better Auth 1.7 this needs the provider to confirm the email and the existing local user to have `emailVerified: true`. Otherwise you get `account_not_linked`.
- Managed Auth does not expose `accountLinking` settings in the SDK, and the plugin set is fixed. The docs do not state the linking configuration for Managed Auth.

Two directions, both untested:

| Direction                                                                           | Expected result                                                    | Class       |
| ----------------------------------------------------------------------------------- | ------------------------------------------------------------------ | ----------- |
| Google account exists, user tries "sign up" with email + password, same address     | Rejected with "user already exists", or linked. Not documented.    | Unconfirmed |
| Email + password account exists and is verified, user clicks "Continue with Google" | Likely linked implicitly. Not documented for Managed Auth.         | Unconfirmed |
| Google-only account, user wants to add a password                                   | No supported self-service path. Password reset link might set one. | Unconfirmed |

**Recommendation:** ship Google sign-in, and write the copy for the safe case only:
"Use the same sign-in method you used to create your account."
Do not show an "add a password" option. Do not merge accounts by email in app code.
Add both directions to the spike list. If the spike shows that a reset link sets a password on a Google-only account, you can offer "set a password" through the reset flow. If not, leave it out.

If this limitation is not acceptable, the alternative is to **not enable Google in Phase 1**. Email and password only. Add Google later, when linking is confirmed. This is the safest product choice.

### 1.10 Item 9 — User ID format and stability

**Verified.**

- Table: `neon_auth.user`.
- Column: `id`, type **`uuid`**, default `gen_random_uuid()` (from the official Drizzle schema in Neon's Next.js guide).
- The JWT `sub` claim is the same value. Example: `dc42fa70-09a7-4038-a3bb-f61dda854910`.
- Neon's RLS helpers confirm it: `auth.uid()` returns `sub` as `uuid`, and `auth.user_id()` returns it as `text`.
- The ID is stable for the life of the user. It changes never, except if you delete the user and create a new one.
- Each branch has its own auth state. A user created on a preview branch is a different row with a different id. That is correct and expected.
- Sessions and cookies do not cross branches. Users must sign in again on a preview.

**Consequence for the blueprint:** the schema uses `text` for every user id column. That is safe but imprecise.
Change these columns to `uuid` (details in section 3).

### 1.11 Item 10 — What happens to app records on auth deletion

**Verified by design: nothing automatic.**

- Managed Auth owns `neon_auth`. Formivo owns `public`.
- The blueprint creates **no foreign key** into `neon_auth`. So deleting an auth user cannot cascade into app tables.
- The documented API delete removes the auth user only. It says nothing about your tables.
- Therefore app rows survive. They must be deleted by `public.delete_account_data(user_id)`, before the auth delete.

Consequences:

1. Order is fixed: app data first, auth user second.
2. If step 2 fails, the account is still usable. The user can retry. No data loss.
3. If step 1 fails, nothing is deleted. Good.
4. Orphan risk: if step 1 succeeds and step 2 fails, the profile is gone but the auth user can still sign in. Bootstrap must recreate the profile. Add the orphan sweep and the retry row.
5. Do **not** add a foreign key with `ON DELETE CASCADE` to `neon_auth.user`. It would make an auth-side operation delete business data, with no confirmation and no audit row.

### 1.12 Decision 1 verdict

**Keep Neon Managed Auth.** It meets the product needs, with two documented limits and one unconfirmed behaviour.

- Password reset: use the copied Better Auth UI views, restyled. Do not use `resetPasswordForEmail`.
- Account deletion: server action, app delete first, then Neon API delete, with a retry row and an orphan sweep.
- Google: enable it, but test both linking directions in the spike. If linking fails, either accept "same method" copy or drop Google for Phase 1.

---

## 2. Decision 2 — Database security

Priority: **one workspace must never read or write another workspace's data.**

### 2.1 The three options

**A. Restricted role plus centralized checks.**

- One login role `formivo_app`. No table ownership, no `BYPASSRLS`.
- Grants only: `SELECT/INSERT/UPDATE` where needed, no `DELETE` on audit tables.
- Every query takes `workspace_id` from the session and puts it in the `WHERE` clause.
- One repository module is the only place that writes SQL.

**B. Row Level Security with request context.**

- RLS on every tenant table.
- Each request opens a transaction, sets the context with `set_config(..., true)`, and runs its queries.
- Policies compare the row to the context.

**C. Hybrid.**

- A restricted role, as in A.
- RLS on tenant tables, as in B.
- One helper is the only way to get a database handle. It always opens a transaction and always sets the context.
- A small number of narrow `SECURITY DEFINER` functions handle the paths that have no user context.

### 2.2 Comparison

| Criterion                     | A. Role + checks                    | B. RLS only                                     | C. Hybrid                                      |
| ----------------------------- | ----------------------------------- | ----------------------------------------------- | ---------------------------------------------- |
| Workspace isolation           | Only if every query is correct      | Enforced by the database                        | Enforced by the database, plus least privilege |
| A missed `WHERE workspace_id` | **Leaks data**                      | Blocked                                         | Blocked                                        |
| Server-side query safety      | Depends on review                   | Strong                                          | Strong                                         |
| Pooling and session context   | No context needed                   | Needs `SET LOCAL` discipline                    | Same, enforced by one helper                   |
| Background jobs and webhooks  | Easy                                | Need a deliberate context or a definer function | Defined, narrow exception path                 |
| Public intake                 | Easy, but the role has broad grants | Needs an unauthenticated path                   | `SECURITY DEFINER` function only               |
| Client portal                 | Easy, but easy to over-grant        | Needs a second policy family                    | Second policy family                           |
| Performance                   | Best                                | One extra index check per row                   | Same as B                                      |
| Maintenance                   | Low now, high risk later            | Medium: policies must change with the schema    | Medium                                         |
| Failure mode                  | Silent data leak                    | Query returns no rows (fails closed)            | Fails closed                                   |

### 2.3 Pooling: the real risk, and why it is manageable

This is the part that decides the question.

- Neon's pooled endpoint runs PgBouncer in **transaction mode**. The server connection returns to the pool after every transaction.
- In transaction mode, a plain `SET` is **not supported** in the way you expect. The value stays on the server connection. The next client that gets that connection inherits it. A leftover tenant id can make one user read another user's rows.
- The safe form is `SET LOCAL`, or `set_config('app.x', value, true)`. The value ends when the transaction ends, which is exactly when PgBouncer takes the connection back.
- Neon's own guide shows the failure: with `SET` in transaction mode, a second client with no context can read another tenant's rows. With `SET LOCAL`, the second client sees zero rows.

**Conclusion:** RLS is safe on Neon if, and only if, the context is set per transaction and never with a plain `SET`.
A single helper that always does both makes this structural. That is the core of option C.

### 2.4 Recommendation: C, hybrid

Use the hybrid, with these rules. They are not optional.

#### Rule 1 — Roles

```sql
-- Owner of the objects. Used only by migrations. No app traffic.
-- create role formivo_owner login password ...;   -- done once, outside migrations

-- App role. No ownership. No BYPASSRLS. Least privilege.
create role formivo_app login password :'app_password'
  nosuperuser nocreatedb nocreaterole noinherit noreplication nobypassrls;

grant usage on schema public to formivo_app;
grant usage on schema app to formivo_app;

grant select, insert, update on
  public.profiles, public.account_roles, public.workspaces,
  public.workspace_members, public.forms, public.submissions,
  public.client_invitations, public.form_client_permissions,
  public.subscriptions, public.usage_periods, public.webhook_events,
  public.submission_idempotency, public.email_log
  to formivo_app;

-- No DELETE on audit or submission history. Soft delete only.
grant delete on public.workspace_members, public.form_client_permissions to formivo_app;

grant execute on function
  public.record_submission(uuid, timestamptz, timestamptz, integer, jsonb, text, jsonb, text),
  public.consume_rate_limit(text, timestamptz, integer),
  public.accept_client_invitation(text, uuid, text, integer),
  public.delete_account_data(uuid)
  to formivo_app;

-- Rate limit and ops tables: no direct access. Functions only.
revoke all on public.rate_limit_buckets from formivo_app;
revoke all on public.audit_logs from formivo_app;
```

Notes:

- `formivo_app` must **not** own the tables. A table owner bypasses RLS unless you force it. Do not rely on `FORCE ROW LEVEL SECURITY`; keep ownership separate instead.
- The app role gets no access to `neon_auth`. It reads the user email and id from the session, not from auth tables. This keeps the two domains separate, as you asked.
- Creating roles needs the project owner role (`neondb_owner`). Confirm in the spike that it has `CREATEROLE`. If it does not, create the roles in the console.

#### Rule 2 — One way to query tenant data

```ts
// src/lib/db/tenant.ts  (design only, not implemented yet)
import { Pool, PoolClient } from "pg";

const pool = new Pool({ connectionString: process.env.DATABASE_URL_POOLED, max: 5 });

export type TenantContext = { userId: string; workspaceIds: string[] };

// The ONLY exported way to run a tenant query.
export async function withTenant<T>(
  ctx: TenantContext,
  fn: (db: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("begin");
    // set_config(..., true) is SET LOCAL. It ends with the transaction.
    await client.query(`select set_config('app.user_id', $1, true)`, [ctx.userId]);
    await client.query(`select set_config('app.workspace_ids', $2, true)`, [
      ctx.workspaceIds.join(","),
    ]);
    const result = await fn(client);
    await client.query("commit");
    return result;
  } catch (err) {
    await client.query("rollback");
    throw err;
  } finally {
    client.release();
  }
}
```

How this cannot leak across pooled connections:

1. The context is set inside an open transaction, on the same client that runs the query.
2. `set_config(..., true)` is transaction-scoped. On `commit` or `rollback` it is gone.
3. PgBouncer returns the server connection to the pool at transaction end, which is the same moment the value ends.
4. A request with no context sees `current_setting('app.user_id', true)` as `NULL` or `''`. Every policy compares against that, so it matches no row.

**No plain `SET` anywhere.** Add a lint rule and a test that greps the code for `set_config(` with `false`.

#### Rule 3 — Policies

Policies use small `STABLE` `SECURITY DEFINER` helpers. This keeps policies short and avoids recursion on `workspace_members`.

```sql
create schema if not exists app;

create or replace function app.current_user_id() returns uuid
language sql stable
as $$ select nullif(current_setting('app.user_id', true), '')::uuid $$;

create or replace function app.is_workspace_member(ws uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, public
as $$
  select exists (
    select 1 from public.workspaces w
    where w.id = ws and w.owner_user_id = app.current_user_id()
  ) or exists (
    select 1 from public.workspace_members m
    where m.workspace_id = ws and m.user_id = app.current_user_id()
  );
$$;

create or replace function app.has_form_access(f uuid) returns boolean
language sql stable security definer set search_path = pg_catalog, public
as $$
  select exists (
    select 1 from public.forms fm
    join public.workspaces w on w.id = fm.workspace_id
    where fm.id = f and w.owner_user_id = app.current_user_id()
  ) or exists (
    select 1 from public.form_client_permissions p
    where p.form_id = f
      and p.client_user_id = app.current_user_id()
      and p.revoked_at is null
  );
$$;

alter table public.workspaces            enable row level security;
alter table public.workspace_members     enable row level security;
alter table public.forms                 enable row level security;
alter table public.submissions           enable row level security;
alter table public.client_invitations    enable row level security;
alter table public.form_client_permissions enable row level security;
alter table public.usage_periods         enable row level security;
alter table public.subscriptions         enable row level security;

create policy workspaces_rw on public.workspaces
  for all to formivo_app
  using (app.is_workspace_member(id))
  with check (owner_user_id = app.current_user_id());

create policy workspace_members_rw on public.workspace_members
  for all to formivo_app
  using (user_id = app.current_user_id() or app.is_workspace_member(workspace_id))
  with check (app.is_workspace_member(workspace_id));

create policy forms_rw on public.forms
  for all to formivo_app
  using (app.is_workspace_member(workspace_id))
  with check (app.is_workspace_member(workspace_id));

-- Developer sees all submissions in the form. Client sees them only with a live permission.
create policy submissions_select on public.submissions
  for select to formivo_app
  using (app.has_form_access(form_id));

create policy submissions_write on public.submissions
  for insert to formivo_app
  with check (app.has_form_access(form_id));

create policy submissions_update on public.submissions
  for update to formivo_app
  using (app.has_form_access(form_id))
  with check (app.has_form_access(form_id));
```

Indexes that make the helper calls cheap:
`workspaces(owner_user_id)` already exists as a unique index; `workspace_members(workspace_id, user_id)` is the primary key; `form_client_permissions(form_id, client_user_id)` already exists.

#### Rule 4 — The four exception paths

RLS cannot serve these. Each gets a narrow, audited path.

| Path                                    | How                                                                                                                                                                                                                                              | Why it is safe                                                                                         |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------ |
| Public form intake (`POST /api/f/[id]`) | `record_submission(...)` is `SECURITY DEFINER`, owned by `formivo_owner`. The app role has `EXECUTE` only.                                                                                                                                       | No general table access. The function takes a form id and writes one row. It cannot read another form. |
| Rate limit                              | `consume_rate_limit(...)`, `SECURITY DEFINER`.                                                                                                                                                                                                   | Touches one table, returns one integer.                                                                |
| Invitation acceptance                   | `accept_client_invitation(...)`, `SECURITY DEFINER`, called with the caller's own id from the session.                                                                                                                                           | Locks one row, checks the email match, one write path.                                                 |
| Polar and Neon webhooks, cron jobs      | A second role `formivo_worker`, `SELECT` on `subscriptions` and `webhook_events` only, plus `EXECUTE` on a `find_workspace_by_provider_subscription(text)` function. All tenant writes then go through `withTenant` with the resolved workspace. | The worker can look up a tenant but cannot read tenant content.                                        |

Add `set search_path = pg_catalog, public` to every `SECURITY DEFINER` function. Revoke `EXECUTE` from `public` on all of them.

#### Rule 5 — Proof by test

These tests are mandatory before the schema is accepted:

1. **Cross-tenant read.** Two workspaces, two users. User A sets context for A, queries `forms` with no `WHERE`. Result contains only A's rows.
2. **No context.** Same query with no `set_config`. Result is zero rows. It must not error and must not return data.
3. **Pool leak.** Connect through the **pooled** host with `max: 1`. Run tenant A's request, then tenant B's, concurrently. Assert no overlap. This is the test that catches a plain `SET`.
4. **Client scope.** A client with a permission on form X gets X's submissions and nothing else. After `revoked_at` is set, it gets zero rows.
5. **Intake caps.** Public POST to a form in workspace B cannot read or write workspace A, and cannot bypass the plan cap.
6. **Missing filter.** Delete the `WHERE workspace_id` from one test query on purpose. The test must fail. This proves RLS is doing the work, not the query.

### 2.5 Decision 2 verdict

**Use option C: restricted role, RLS on tenant tables, request context per transaction, narrow definer functions for the four exception paths.**

Why not A alone: one missed filter is a silent cross-workspace leak. That is your top priority risk, and A does not defend against it.
Why not B alone: without least privilege, the app role could still run DDL or delete audit rows. RLS and grants cover different mistakes.

Cost, stated plainly:

- Every tenant query must run inside `withTenant`. Server components that query outside it will see zero rows. That is a fail-closed bug, not a leak, but it will cost debugging time.
- Adding a table means adding a policy in the same migration. Put this in the schema test: a table with `workspace_id` and no policy fails CI.
- Transactions per query add a small latency. Measure it in the spike.

---

## 3. Decision 3 — Schema validation

### 3.1 User ID type: confirmed `uuid`

Change every auth-user column from `text` to `uuid`, and keep **no foreign key** into `neon_auth`.

```sql
-- Corrected identity columns. Owner is profiles.
create table public.profiles (
  user_id      uuid primary key,
  display_name text not null check (char_length(display_name) between 1 and 100),
  avatar_url   text check (avatar_url is null or char_length(avatar_url) <= 2048),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table public.account_roles (
  user_id    uuid not null references public.profiles (user_id) on delete cascade,
  role       text not null check (role in ('developer', 'client')),
  created_at timestamptz not null default now(),
  primary key (user_id, role)
);
```

Columns to change from `text` to `uuid`:

| Table                     | Column                | Key                                              |
| ------------------------- | --------------------- | ------------------------------------------------ |
| `profiles`                | `user_id`             | primary key                                      |
| `account_roles`           | `user_id`             | FK to `profiles`                                 |
| `workspaces`              | `owner_user_id`       | FK to `profiles`                                 |
| `workspace_members`       | `user_id`             | FK to `profiles`                                 |
| `client_invitations`      | `invited_by_user_id`  | FK to `profiles`                                 |
| `client_invitations`      | `accepted_by_user_id` | FK to `profiles`, nullable                       |
| `form_client_permissions` | `client_user_id`      | FK to `profiles`                                 |
| `subscriptions`           | `user_id`             | FK to `profiles`, nullable, `on delete set null` |
| `audit_logs`              | `actor_user_id`       | no FK, nullable                                  |

Add a check that rejects a nil UUID: `check (user_id <> '00000000-0000-0000-0000-000000000000')`.

Why FK to `profiles` and not to `neon_auth.user`:

- `profiles` is Formivo's own table, so the app controls the constraints and the deletion order.
- Deleting a profile cascades to roles and memberships, which is what account deletion wants.
- Managed Auth can change its schema. A FK into it would lock the app to that schema and block a branch restore.
- The user id stays the join key. It is the same value as the JWT `sub`.

Keep the check in SQL that the id in the session really exists in `neon_auth.user`? No. Do it in the bootstrap path, and let the orphan sweep fix drift.

### 3.2 Other corrections to the blueprint schema

| #   | Table or item                                                                                                                                   | Problem                                                                | Correction                                                                                                                    |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| 1   | `profiles`                                                                                                                                      | blueprint uses `text`                                                  | `uuid`, as above                                                                                                              |
| 2   | `account_roles`, `workspace_members`, `workspaces.owner_user_id`, `subscriptions.user_id`, invitations, permissions, `audit_logs.actor_user_id` | `text`                                                                 | `uuid`                                                                                                                        |
| 3   | `form_client_permissions.invitation_id`                                                                                                         | no delete rule, so deleting an invitation is blocked by the FK         | `on delete set null`                                                                                                          |
| 4   | `audit_logs.workspace_id`                                                                                                                       | `on delete cascade` erases the audit trail when a workspace is deleted | `on delete set null`; set `actor_user_id` to null in `delete_account_data`                                                    |
| 5   | `workspaces.owner_user_id`                                                                                                                      | no FK, so a profile delete leaves a workspace with a missing owner     | FK to `profiles(user_id)` `on delete cascade` while one workspace per owner holds                                             |
| 6   | `workspace_members.user_id`                                                                                                                     | no FK                                                                  | FK to `profiles(user_id)` `on delete cascade`                                                                                 |
| 7   | `submissions`                                                                                                                                   | no tenant column; RLS must join through `forms`                        | Keep as is, but the policy uses `app.has_form_access(form_id)`. Confirm the planner uses the index on `submissions(form_id)`. |
| 8   | `form_client_permissions`                                                                                                                       | possible duplicate active grant                                        | Add a partial unique index on `(form_id, client_user_id) where revoked_at is null`, and drop the plain unique index           |
| 9   | `rate_limit_buckets`                                                                                                                            | grows without limit                                                    | Cron: `delete from rate_limit_buckets where window_start < now() - interval '1 day'` as `formivo_worker`                      |
| 10  | `webhook_events.provider_event_id`                                                                                                              | the Neon auth webhook has no documented event id                       | Allow `provider_event_id = payload_hash` for `neon_auth`; keep the unique pair                                                |
| 11  | `deletion_requests`                                                                                                                             | does not exist                                                         | Add it; needed for the two-step auth delete                                                                                   |
| 12  | `email_log`                                                                                                                                     | no unique key                                                          | Add optional `dedupe_key text unique` for retry safety                                                                        |
| 13  | `usage_periods`                                                                                                                                 | no RLS in the blueprint                                                | RLS on, policy via `app.is_workspace_member`                                                                                  |
| 14  | `subscriptions`                                                                                                                                 | one row per workspace, unique                                          | OK                                                                                                                            |

Add this table for the account deletion flow:

```sql
create table public.deletion_requests (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null,
  status        text not null default 'pending'
                check (status in ('pending','app_deleted','auth_deleted','failed')),
  attempts      integer not null default 0 check (attempts >= 0),
  last_error    text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create unique index deletion_requests_open_uniq on public.deletion_requests (user_id)
  where status <> 'auth_deleted';
```

### 3.3 Deletion behaviour, end to end

1. `delete_account_data(user_id)` deletes, in one transaction: permissions, invitations created by the user, workspace memberships, workspaces (cascade to forms, submissions, usage, invitations, permissions), subscription, roles, profile. It sets `audit_logs.actor_user_id = null` and `audit_logs.workspace_id = null`.
2. The server action marks `deletion_requests.status = 'app_deleted'`.
3. It calls the Neon API delete.
4. On 204, it marks `auth_deleted`, revokes sessions, sends the `account_deleted` email.
5. On failure, it retries from cron. After 5 attempts, alert the owner.
6. The orphan sweep runs weekly and deletes app data for user ids that are not in `neon_auth.user`.

Check that the workspace-owned cascade does not delete client-owned data that another user needs. Currently a client has a permission row and no workspace. Deleting the developer's workspace removes the client's access, which is correct. The `account_deleted` mail is not sent to the client.

### 3.4 Decision 3 verdict

**Schema is sound after the corrections above.** The important one is `uuid` for the user id.
Auth records and app records stay separate: no FK into `neon_auth`, no app writes to `neon_auth`, no auth reads of app tables.

---

## 4. Decision 4 — Safe technical spike

### 4.1 Status: **not run**

Reasons, all factual:

- No Neon account credentials in this checkout.
- No `NEON_API_KEY`, no `DATABASE_URL`, no auth base URL.
- No Neon CLI installed.
- Creating a Neon project would create a resource on your account. You asked for approval first, and this is a paid-resource question even on the free plan.

So every item below is a **documentation finding**, not a test result.

### 4.2 Spike plan, ready to run

Use a **throwaway Neon branch**, free plan, no production data, no migration.

**Setup**

```bash
npm i -g neon
neon auth                      # sign in
neon projects create --name formivo-spike
neon branches create --name spike --project-id <id>
neon neon-auth enable --project-id <id> --branch-id <branch>
neon neon-auth status --project-id <id> --branch-id <branch>
```

**Checks, in order**

| #   | Check                            | Command or action                                                                              | Pass condition                                                             |
| --- | -------------------------------- | ---------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| 1   | User id type                     | `select id, pg_typeof(id) from neon_auth.user limit 1;` after one sign-up                      | type is `uuid`                                                             |
| 2   | Sign-up, sign-in, sign-out       | One page calling `signUp.email`, `signIn.email`, `signOut`                                     | session set, cookie cleared on sign-out                                    |
| 3   | Verification code                | Trigger sign-up with verification on; confirm the `send.otp` webhook fires and Resend delivers | code arrives, `verifyEmail` sets `emailVerified`                           |
| 4   | Password reset link              | Add the Better Auth UI views; request a reset; confirm the `send.magic_link` webhook           | link arrives, new password works                                           |
| 5   | Reset on a Google-only user      | Create a Google user, then request a reset                                                     | Record the result. This decides whether "set a password" can exist.        |
| 6   | Google first, then email sign-up | Same email, `signUp.email`                                                                     | Record the error code or the link result                                   |
| 7   | Password first, then Google      | Verified password user, then `signIn.social`                                                   | Record: linked, or `account_not_linked`                                    |
| 8   | Session revoke                   | `revokeUserSessions` with an admin role, then call an API as that user                         | 401                                                                        |
| 9   | Account delete                   | `DELETE /projects/{id}/branches/{id}/auth/users/{uid}` with a key                              | 204, `neon_auth.user` row gone, sessions gone                              |
| 10  | App rows after auth delete       | Insert a `profiles` row for that id first, then delete the auth user                           | `profiles` row still there. Proves no cascade.                             |
| 11  | Roles                            | `create role formivo_app ...` as `neondb_owner`                                                | succeeds; `nobypassrls` shows in `pg_roles`                                |
| 12  | RLS through the pooler           | Pooled host, `max: 1`, two tenants                                                             | zero crossover; the `SET LOCAL` test passes and the plain `SET` test fails |
| 13  | Trusted domain and Google        | Own Google client, redirect URI per branch                                                     | sign-in completes, returns to `callbackURL`                                |
| 14  | Preview branch isolation         | Create a child branch                                                                          | own auth URL, own users, cookie rejected                                   |

Write the results to `docs/formivo-spike-results.md`. Add one row per check with pass or fail and the evidence.

### 4.3 What the spike costs

- Free Neon plan, one branch, a few hours. No paid resource.
- Resend: a few test emails on the existing account.
- Google: a test OAuth client, no cost.

### 4.4 Decision 4 verdict

**Run the spike before Phase 2.** It is cheap and it resolves items 5, 6, 7, 9, 10, 11 and 12. Do not write auth or schema code before these results exist.

---

## 5. Integration availability for the implementation phase

You asked me to discover the available integrations. These are the facts for this environment.

| Service     | Integration here               | What I can do with it                                               | What you must do                                                                                          |
| ----------- | ------------------------------ | ------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| GitHub      | Connected (`FaizyabHussain07`) | Read and write repo files, branches, pull requests, checks          | Approve any push or PR                                                                                    |
| Resend      | Connected                      | Send mail, inspect delivery, manage webhook events                  | Confirm the sending domain is verified                                                                    |
| Polar       | Connected (two accounts)       | Read and write products, customers, subscriptions, events, webhooks | Say which account to use                                                                                  |
| Supabase    | Connected (two accounts)       | Read branches, projects. Used for the legacy backup only.           | Approve the backup step                                                                                   |
| **Neon**    | **No MCP integration**         | Nothing through MCP                                                 | Create the Neon account and project, or connect an integration. Then I use the Neon CLI and the Neon API. |
| **Vercel**  | **No MCP integration**         | Nothing through MCP                                                 | Connect Vercel, or give a token. Otherwise deploy manually.                                               |
| **PostHog** | **No MCP integration**         | Nothing through MCP                                                 | Keys in env; I write the client and server events, and you verify in the PostHog UI.                      |

Consequences:

- **Neon:** there is an official Neon CLI and a documented REST API. Both work from this machine. The CLI also manages auth, OAuth providers, trusted domains and webhooks. This is a supported alternative, not a workaround.
- **Vercel:** deployments and env vars have an official REST API and CLI. Without a connection, I can prepare the project and you run `vercel link` and `vercel env add`.
- **PostHog:** the SDK is enough. No MCP needed for the events in the blueprint.
- **Polar:** use the connected app, or the REST API with the access token already in `.env.local`.
- **Resend:** the connected app can send and read events. For the auth webhook, the Neon side holds the signing key; the Resend side only sends mail from our own code.

I will not invent credentials. If a key is missing, I will write the env var name and stop at that step.

---

## 6. Remaining risks

| Risk                                                                          | Level    | Mitigation                                                                                                                         |
| ----------------------------------------------------------------------------- | -------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `resetPasswordForEmail` stays unsupported and the UI package changes shape    | Medium   | Pin the UI package. Restyle the copied components. Keep OTP reset (`forgetPassword.emailOtp`) as a tested fallback.                |
| Account deletion endpoint is beta and needs a project-wide API key            | **High** | Dedicated key, server only, retry row, verification query, orphan sweep, alert on repeated failure. Re-test on every Neon upgrade. |
| Google account linking is undefined                                           | Medium   | Spike items 5 to 7. Ship "use the same method" copy. Drop Google for Phase 1 if linking fails and that is unacceptable.            |
| RLS context missed in a new query path                                        | Medium   | One exported helper. Fail-closed policies. Lint rule. Pooled two-tenant test in CI.                                                |
| A new tenant table ships without a policy                                     | Medium   | Schema test: every table with `workspace_id` must have RLS on and at least one policy, or CI fails.                                |
| Webhook email resend on duplicate delivery                                    | Low      | Hash-based replay guard, 24-hour window.                                                                                           |
| Neon auth webhook payload shape differs from the docs                         | Medium   | Spike check 3. Parse defensively, log the raw body hash, never log the code.                                                       |
| Email link flows need custom SMTP and the docs contradict each other on scope | Low      | Use codes for verification. The reset link uses the webhook, which does not need SMTP. Confirm in the spike.                       |
| Managed Auth regions are AWS only                                             | Low      | Pick the closest AWS region. No IP allow list and no private networking with Managed Auth. Accept for now.                         |
| Plan caps enforced in SQL only                                                | Low      | Keep `record_submission` as the single write path. Test the cap at the boundary.                                                   |

---

## 7. Manual configuration required from you

These steps cannot be done by code. Each one needs your account.

**Neon**

1. Create the project in an AWS region near your users.
2. Enable Managed Auth on the production branch.
3. Create these secrets and put them in Vercel: `NEON_AUTH_BASE_URL`, `NEON_AUTH_COOKIE_SECRET` (32+ random chars), `DATABASE_URL` (direct, migrations only), `DATABASE_URL_POOLED`, `NEON_API_KEY`, `NEON_AUTH_WEBHOOK_PUBLIC_KEY`.
4. Turn on: email sign-in, require verification (code), Google, revoke sessions on password reset.
5. Turn off "Allow localhost" in production.
6. Set the application name to `Formivo`.
7. Add trusted domains: the production origin and the preview wildcard.

**Google Cloud** 8. Create the OAuth client, add the redirect URI `{NEON_AUTH_BASE_URL}/callback/google` for each branch. 9. Add the app origins. Fill in and publish the consent screen. Complete verification if Google asks.

**Resend** 10. Verify the sending domain. Keep `RESEND_API_KEY` and `RESEND_FROM_EMAIL`. 11. Confirm the auth webhook URL is public and reachable over HTTPS.

**Polar** 12. Confirm which account to use. Keep the product ids for light, pro and agency, monthly and yearly. 13. Set the webhook URL to the new domain and rotate the webhook secret.

**Vercel** 14. Create the project, link the repo, add every env var to Production and Preview.

**PostHog** 15. Create the project, add `NEXT_PUBLIC_POSTHOG_KEY` and `NEXT_PUBLIC_POSTHOG_HOST`.

---

## 8. Final decision checklist

Answer these before implementation starts. Each one changes code.

- [ ] **1. Managed Auth stays.** Confirm you accept the UI-component path for password reset. If not, we switch to self-hosted Better Auth before Phase 2.
- [ ] **2. Account deletion.** Confirm the Neon API key approach with a beta endpoint is acceptable. If not, choose self-hosted Better Auth or no self-service deletion.
- [ ] **3. Google in Phase 1.** Keep Google now, or email and password only until linking is confirmed?
- [ ] **4. RLS from day one.** Approve option C, including the transaction-per-query rule and the four exception paths.
- [ ] **5. User id columns become `uuid`.** Approve the change to the blueprint schema.
- [ ] **6. Spike first.** Approve a free Neon branch and a short spike before any app code.
- [ ] **7. Neon access.** Create the account and project, or connect an integration, so I can use the CLI and API.
- [ ] **8. Vercel access.** Connect it, or accept that you run the deploy steps.
- [ ] **9. Polar account.** Choose one of the two connected accounts.
- [ ] **10. Region.** Choose the Neon region before the project is created. It cannot be changed later without a rebuild.

---

## 9. Sources

All read on 11 December 2026.

- Managed Better Auth overview: https://neon.com/docs/auth/about
- Authentication flow, JWT and `auth.uid()` / `auth.user_id()`: https://neon.com/docs/auth/authentication-flow
- User and schema example, `uuid` id: https://neon.com/guides/neon-auth-nextjs
- Password reset: https://neon.com/docs/auth/guides/password-reset
- User management, `changePassword`, no email change: https://neon.com/docs/auth/guides/user-management
- Admin plugin, documented method list: https://neon.com/docs/auth/guides/plugins/admin
- Social OAuth, shared keys, redirect URI, Google branding: https://neon.com/docs/auth/guides/setup-oauth
- Email verification, code vs link, 15 minutes: https://neon.com/docs/auth/guides/email-verification
- Custom emails, `send.otp` and `send.magic_link`: https://neon.com/docs/auth/guides/customize-emails
- Webhooks, Ed25519 JWS: https://neon.com/docs/auth/guides/webhooks
- Production checklist, custom provider, application name: https://neon.com/docs/auth/production-checklist
- Delete auth user, beta, `DELETE /projects/{id}/branches/{id}/auth/users/{uid}`: https://neon.com/docs/reference/api/auth/delete-branch-neon-auth-user
- Neon API TypeScript SDK, `neon.auth.users.delete`: https://neon.com/docs/reference/typescript-sdk
- Connection pooling, transaction mode and `SET LOCAL`: https://neon.com/docs/connect/connection-pooling
- Neon guide on the pooled `SET LOCAL` trap: https://neon.com/guides/test-rls-on-neon-branches
- Better Auth account linking and `account_not_linked`: https://better-auth.com/docs/concepts/users-accounts
- Better Auth `accountLinking` options: https://better-auth.com/docs/reference/options
- Blueprint under validation: `docs/formivo-rebuild-blueprint.md`
- Earlier audit: `docs/phase-1-migration-audit.md`
