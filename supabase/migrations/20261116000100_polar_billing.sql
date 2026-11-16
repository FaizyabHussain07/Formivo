-- Formivo: Polar billing provider.
--
-- Additive and non-destructive:
--   * moves the provider default to Polar for new rows;
--   * stores the Supabase user id, the Polar product id, the billing interval and the
--     cancellation/end timestamps so entitlement decisions never have to call Polar;
--   * keeps existing rows exactly as they are (ids and periods are historical records
--     and are never rewritten by this migration).
--
-- Billing writes remain service-role only: the RLS policies from
-- 20261028000700_rls_policies.sql give workspace owners SELECT and nothing else.

alter table public.subscriptions
  alter column provider set default 'polar';

alter table public.subscriptions
  add column if not exists user_id uuid references auth.users (id) on delete set null,
  add column if not exists provider_product_id text,
  add column if not exists billing_interval text,
  add column if not exists canceled_at timestamptz,
  add column if not exists ended_at timestamptz;

-- Webhooks look subscriptions up by Polar id and customers up by user id.
create index if not exists subscriptions_user_idx
  on public.subscriptions (user_id)
  where user_id is not null;

create index if not exists subscriptions_provider_subscription_idx
  on public.subscriptions (provider, provider_subscription_id)
  where provider_subscription_id is not null;

comment on column public.subscriptions.user_id is
  'Supabase auth user that owns this subscription (also the Polar external customer id).';
comment on column public.subscriptions.provider_product_id is
  'Polar product id. Resolves the plan on subscription events.';
comment on column public.subscriptions.billing_interval is
  'Polar recurring_interval, for example month.';
comment on column public.subscriptions.canceled_at is
  'When the customer cancelled in Polar. Access may continue until current_period_end.';
comment on column public.subscriptions.ended_at is
  'When Polar ended the subscription. An ended subscription never grants Pro access.';
