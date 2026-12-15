# Google sign-in with Neon Managed Auth

Last verified: 11 December 2026.

## What is configured

Checked through the Neon API (`GET /projects/{project}/branches/{branch}/auth/...`).
No secret is printed, logged or committed.

| Branch              | Google provider                    | Client id            | Trusted domains                                  | Email provider                                                       |
| ------------------- | ---------------------------------- | -------------------- | ------------------------------------------------ | -------------------------------------------------------------------- |
| `main` (production) | `standard` (your own client)       | `826043740323-…`     | `https://formivo.faizyab.me`                     | Resend SMTP, `smtp.resend.com:465`, sender `team@formivo.faizyab.me` |
| `dev` (local)       | `shared` (Neon development client) | Neon's shared client | `http://localhost:3000`, `http://127.0.0.1:3100` | Neon shared mailer, `auth@mail.myneon.app`                           |

Notable: the shared Google client still exists on `dev`. It is the development
provider and it must not be used in production. Production already uses your own
client, so this is correct.

## The redirect URI Google must accept

Google Cloud Console must contain exactly this authorized redirect URI for the
production OAuth client:

```text
https://ep-curly-block-biwo0rro.neonauth.c-5.ap-southeast-1.aws.neon.tech/neondb/auth/callback/google
```

A probe of `POST {auth}/sign-in/social` on `main` returned a Google URL with
`client_id=826043740323-…` and that exact `redirect_uri`. If the Google console
holds a different URI, Google shows `redirect_uri_mismatch`. The console values
cannot be read from here, so this is the one step only you can confirm.

The app callback (`https://formivo.faizyab.me/auth/google`) is not registered in
Google. It is the `callbackURL` that Managed Auth redirects to after it sets the
session, and it is covered by the trusted domain.

## How the app uses it

1. Login and signup pages show **Continue with Google**.
2. The browser posts `{ provider: "google", callbackURL: "/auth/google?next=…" }` to
   our own `/api/auth/sign-in/social`. That route is the Managed Auth handler.
3. Managed Auth redirects to Google, then back to its own `/callback/google`.
4. Managed Auth sets the session cookie on our origin and redirects to `/auth/google`.
5. `src/app/auth/google/route.ts` reads the session from the auth server, bootstraps
   the account (developer, or client when an invitation exists), records the verified
   email with `public.mark_email_verified`, and redirects by role.

The provider secret never reaches this repository, the browser or the logs.

## Account linking

Better Auth links accounts by default, but only when the provider confirms the email
as verified. Google sends `email_verified: true`, so:

- Email/password account, then Google with the same address: the Google account is
  linked to the existing user. One account, no duplicate.
- Google account, then email/password: the account has no password, so password
  sign-in fails until the user sets one with **Forgot your password**. The reset
  email goes to the verified address, so this is safe. There is no duplicate account
  and no path into someone else's account.
- An unverified email never links. A provider that does not confirm the address is
  not trusted, and Neon's shared development client is not used in production.

No custom linking code exists, and none should be added.

## What is not tested yet

- The Google consent screen itself. This needs a real Google account in a browser.
  Steps for you are in `docs/implementation-progress.md`.
- The full link and unlink flows described above, for the same reason.

## Switching verification to Managed Auth

Production already sends Managed Auth email through Resend SMTP, which covers
verification, password reset and other auth mail. Formivo still issues its own
six-digit code for its own gate, stored in `public.profiles`.

Moving that gate to Managed Auth means:

1. Enable Resend SMTP on `dev` too, or test on production only.
2. Set `email_and_password`: `require_email_verification: true`,
   `email_verification_method: "otp"`, `send_on_sign_up: true`.
3. Replace the `/verify` page with `POST /api/auth/email-otp/verify-email` and
   delete the custom code tables and functions in a later migration.
4. Migrate existing unverified accounts deliberately, not silently.

This is a separate change with its own test pass. It is not done yet.
