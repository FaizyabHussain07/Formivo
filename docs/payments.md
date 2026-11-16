# Polar payments

Formivo bills through **Polar** as the merchant of record. Checkout opens as soon as Polar is
configured; live is the default environment.

Plans and prices live in `src/lib/billing/plans.ts`. That file is the only place a limit or a price
is defined; the pricing page, the billing page, JSON-LD and the server-side entitlement checks all
read it.

## Environment

| Variable               | Public?    | Where it comes from                                              |
| ---------------------- | ---------- | ---------------------------------------------------------------- |
| `POLAR_SERVER`         | server     | `production` (default) or `sandbox`. Selects the API host.       |
| `POLAR_ACCESS_TOKEN`   | **secret** | Polar → Settings → Organization access tokens (`polar_oat_...`). |
| `POLAR_WEBHOOK_SECRET` | **secret** | The endpoint's signing secret (`whsec_...`).                     |
| `POLAR_PRODUCT_LITE`   | server     | Product catalogue → Formivo Lite (`$9` monthly, UUID).           |
| `POLAR_PRODUCT_PRO`    | server     | Product catalogue → Formivo Pro (`$19` monthly, UUID).           |
| `POLAR_PRODUCT_AGENCY` | server     | Product catalogue → Formivo Agency (`$49` monthly, UUID).        |

Free never has a product id and never opens a checkout. No Polar secret is ever exposed to the
browser, and there is no client-side Polar script: checkout is a full-page redirect.

Sandbox and live credentials must never be mixed. The SDK environment is derived from
`POLAR_SERVER` and defaults to production, so a live deployment never silently opens a sandbox
checkout. Set `POLAR_SERVER=sandbox` explicitly only for tests.

## Checkout flow

1. The billing page posts a plan to `startCheckoutAction`.
2. The server re-checks availability and reads the authenticated Supabase user. The plan comes
   from the server's own mapping, never from a client price.
3. `polar.checkouts.create()` is called with that product, `external_customer_id` = the Supabase
   user id, `customer_email`, `metadata.workspace_id` and `metadata.plan`, and `allow_trial: false`.
4. The browser is redirected to the returned Polar checkout URL.
5. The redirect back to `/billing?checkout=success` only refreshes the page. **No plan is granted
   from the browser.**

An existing subscriber does not create a second subscription: the action calls
`polar.subscriptions.update(id, { product_id, proration_behavior: "prorate" })` instead.

## Webhook

Point the endpoint at `https://<your-domain>/api/webhooks/polar` and subscribe to:

`subscription.created`, `subscription.updated`, `subscription.active`, `subscription.cycled`,
`subscription.canceled`, `subscription.revoked`, `subscription.past_due`, `subscription.paused`,
`subscription.resumed`, `subscription.uncanceled`, `subscription.migrated`, `order.paid`.

Verification uses the official `webhooks.validateEvent` helper from `@polar-sh/sdk/2026-10`
(Standard Webhooks: HMAC-SHA256 over `id.timestamp.body` from the `webhook-id`,
`webhook-timestamp` and `webhook-signature` headers). An invalid signature returns **403**.

Every delivery is recorded in `webhook_events` under `(provider, provider_event_id)`, where the id
is `webhook-id`. A redelivery whose first attempt completed is acknowledged and ignored; one whose
processing failed is retried. `order.paid` is audit-only and never changes a plan.

The subscription row is the only state the UI reads. `src/lib/billing/entitlements.ts` maps it to
limits:

- `active`, `trialing` → Pro access.
- `past_due` → Pro access is kept while Polar retries the payment.
- `canceled` + `cancel_at_period_end` → access until `current_period_end`, then Free.
- `unpaid`, `revoked`, `ended_at` set, or an expired period → Free.

## Billing management

`openBillingPortalAction` calls `polar.customerSessions.create({ external_customer_id })`, where the
external id is the authenticated Supabase user id. The returned `customer_portal_url` is the Polar
customer portal for that user only; another customer is never reachable.

## Availability

`src/lib/billing/availability.ts` is the single gate used by the pricing page, the billing page
and the server action:

- Polar credentials and all three product ids present → checkout enabled.
- Otherwise → disabled with an explicit "not configured" state.

There is no separate production switch: configuring live credentials enables live checkout, and
the server action enforces the same value the buttons show.

## Live setup

1. Create the three monthly products in the Polar organization: **Formivo Lite** ($9), **Formivo
   Pro** ($19) and **Formivo Agency** ($49), all USD, monthly recurring, no trial.
2. Put their ids in `POLAR_PRODUCT_LITE`, `POLAR_PRODUCT_PRO` and `POLAR_PRODUCT_AGENCY`, and set
   `POLAR_SERVER=production` (also the default).
3. Set `POLAR_ACCESS_TOKEN` to a live organization access token and keep it server-only.
4. Create the webhook endpoint `<app>/api/webhooks/polar` with the events above and set its
   `whsec_...` secret as `POLAR_WEBHOOK_SECRET`.
5. Apply the migrations, deploy, then sign in as a verified developer.
6. `/billing` → choose Lite, Pro and Agency in turn; each must open Polar's hosted checkout.
7. Complete one real checkout. The redirect back grants nothing until the signed webhook arrives;
   then the subscription row gains the plan, `provider=polar`, the product id and the billing
   period, and `/billing` shows the new limits.
8. Send an unsigned request to the endpoint and confirm it returns 403; re-send a delivery id and
   confirm it is recorded once and changes nothing.
9. Open the customer portal from `/billing` and confirm it is the Polar portal for that customer.
10. Cancel in the portal: access continues to the period end, then the Free limits apply.
11. Change plan on an existing subscription and confirm proration plus the updated webhook.

## Sandbox (optional)

For tests only: create the same three products in the Polar **sandbox** organization, use sandbox
credentials and set `POLAR_SERVER=sandbox`. Sandbox and live values must never be mixed.
