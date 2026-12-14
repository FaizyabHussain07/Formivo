-- Formivo application schema. Owner: neondb_owner. Never applied through the pooler.
-- Identity columns are uuid and match the Neon Auth user id (JWT sub).
-- There is no foreign key into neon_auth: the managed schema is not ours.

create extension if not exists pg_trgm;

create table public.profiles (
  user_id      uuid primary key,
  email        text not null check (char_length(email) between 3 and 254),
  display_name text not null check (char_length(btrim(display_name)) between 1 and 100),
  avatar_url   text check (avatar_url is null or char_length(avatar_url) <= 2048),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index profiles_email_idx on public.profiles (lower(email));

create table public.account_roles (
  user_id    uuid not null references public.profiles (user_id) on delete cascade,
  role       text not null check (role in ('developer', 'client')),
  created_at timestamptz not null default now(),
  primary key (user_id, role)
);

create table public.workspaces (
  id                uuid primary key default gen_random_uuid(),
  owner_user_id     uuid not null references public.profiles (user_id) on delete cascade,
  name              text not null check (char_length(btrim(name)) between 1 and 80),
  slug              text unique check (slug is null or char_length(slug) between 1 and 80),
  tour_completed_at timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create unique index workspaces_owner_unique_idx on public.workspaces (owner_user_id);

create table public.workspace_members (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id      uuid not null references public.profiles (user_id) on delete cascade,
  role         text not null check (role in ('owner', 'admin', 'member')),
  created_at   timestamptz not null default now(),
  primary key (workspace_id, user_id)
);

create index workspace_members_user_idx on public.workspace_members (user_id);

create table public.forms (
  id                 uuid primary key default gen_random_uuid(),
  workspace_id       uuid not null references public.workspaces (id) on delete cascade,
  name               text not null check (char_length(btrim(name)) between 1 and 120),
  description        text check (description is null or char_length(description) <= 2000),
  status             text not null default 'active' check (status in ('active', 'paused')),
  notification_email text check (
                       notification_email is null
                       or notification_email ~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'
                     ),
  allowed_origins    text[] not null default '{}',
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  constraint forms_allowed_origins_max check (cardinality(allowed_origins) <= 20)
);

create index forms_workspace_created_idx on public.forms (workspace_id, created_at desc);
create index forms_workspace_status_idx  on public.forms (workspace_id, status);

create table public.submissions (
  id            uuid primary key default gen_random_uuid(),
  form_id       uuid not null references public.forms (id) on delete cascade,
  data          jsonb not null check (jsonb_typeof(data) = 'object'),
  metadata      jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  status        text not null default 'new'
                check (status in ('new','read','contacted','qualified','converted','archived')),
  source_origin text check (source_origin is null or char_length(source_origin) <= 512),
  search_text   text not null default '',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index submissions_form_created_idx        on public.submissions (form_id, created_at desc);
create index submissions_form_status_created_idx on public.submissions (form_id, status, created_at desc);
create index submissions_created_idx             on public.submissions (created_at desc);
create index submissions_search_trgm_idx         on public.submissions using gin (search_text gin_trgm_ops);

create table public.client_invitations (
  id                  uuid primary key default gen_random_uuid(),
  form_id             uuid not null references public.forms (id) on delete cascade,
  invited_email       text not null check (
                        invited_email = lower(btrim(invited_email))
                        and char_length(invited_email) between 3 and 254
                      ),
  token_hash          text not null unique check (char_length(token_hash) = 64),
  status              text not null default 'pending'
                      check (status in ('pending','accepted','revoked','expired')),
  invited_by_user_id  uuid not null references public.profiles (user_id) on delete cascade,
  expires_at          timestamptz not null,
  accepted_by_user_id uuid references public.profiles (user_id) on delete set null,
  accepted_at         timestamptz,
  revoked_at          timestamptz,
  created_at          timestamptz not null default now(),
  constraint client_invitations_expiry check (expires_at > created_at),
  constraint client_invitations_accepted_at check (status <> 'accepted' or accepted_at is not null)
);

create unique index client_invitations_pending_form_email_uniq
  on public.client_invitations (form_id, invited_email) where status = 'pending';
create index client_invitations_form_idx   on public.client_invitations (form_id);
create index client_invitations_email_idx  on public.client_invitations (invited_email);
create index client_invitations_expiry_idx on public.client_invitations (expires_at);

create table public.form_client_permissions (
  id             uuid primary key default gen_random_uuid(),
  form_id        uuid not null references public.forms (id) on delete cascade,
  client_user_id uuid not null references public.profiles (user_id) on delete cascade,
  invitation_id  uuid references public.client_invitations (id) on delete set null,
  granted_at     timestamptz not null default now(),
  revoked_at     timestamptz,
  created_at     timestamptz not null default now()
);

create unique index form_client_permissions_form_user_live_uniq
  on public.form_client_permissions (form_id, client_user_id) where revoked_at is null;
create index form_client_permissions_user_idx on public.form_client_permissions (client_user_id);
create index form_client_permissions_form_idx on public.form_client_permissions (form_id);

create table public.subscriptions (
  id                       uuid primary key default gen_random_uuid(),
  workspace_id             uuid not null unique references public.workspaces (id) on delete cascade,
  user_id                  uuid references public.profiles (user_id) on delete set null,
  plan_key                 text not null default 'free'
                           check (plan_key in ('free','light','pro','agency')),
  status                   text not null default 'active'
                           check (status in ('active','on_trial','paused','past_due','cancelled','expired')),
  provider                 text not null default 'polar' check (provider in ('polar')),
  provider_customer_id     text,
  provider_subscription_id text unique,
  provider_product_id      text,
  price_id                 text,
  billing_interval         text check (billing_interval is null or billing_interval in ('month','year')),
  current_period_start     timestamptz,
  current_period_end       timestamptz,
  cancel_at_period_end     boolean not null default false,
  canceled_at              timestamptz,
  ended_at                 timestamptz,
  provider_updated_at      timestamptz,
  created_at               timestamptz not null default now(),
  updated_at               timestamptz not null default now()
);

create index subscriptions_user_idx on public.subscriptions (user_id) where user_id is not null;
create index subscriptions_provider_idx
  on public.subscriptions (provider, provider_subscription_id)
  where provider_subscription_id is not null;
create index subscriptions_customer_idx on public.subscriptions (provider_customer_id)
  where provider_customer_id is not null;

create table public.usage_periods (
  id               uuid primary key default gen_random_uuid(),
  workspace_id     uuid not null references public.workspaces (id) on delete cascade,
  period_start     timestamptz not null,
  period_end       timestamptz not null,
  submission_count integer not null default 0 check (submission_count >= 0),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint usage_periods_window check (period_end > period_start),
  constraint usage_periods_unique unique (workspace_id, period_start, period_end)
);

create table public.webhook_events (
  id                uuid primary key default gen_random_uuid(),
  provider          text not null check (provider in ('polar','neon_auth','resend')),
  provider_event_id text not null,
  event_type        text,
  payload_hash      text,
  processed_at      timestamptz,
  created_at        timestamptz not null default now(),
  constraint webhook_events_unique unique (provider, provider_event_id)
);

create table public.submission_idempotency (
  id              uuid primary key default gen_random_uuid(),
  form_id         uuid not null references public.forms (id) on delete cascade,
  idempotency_key text not null check (char_length(idempotency_key) between 1 and 255),
  request_hash    text not null,
  submission_id   uuid references public.submissions (id) on delete set null,
  created_at      timestamptz not null default now(),
  constraint submission_idempotency_unique unique (form_id, idempotency_key)
);

create index submission_idempotency_created_idx on public.submission_idempotency (created_at);

create table public.rate_limit_buckets (
  bucket        text not null,
  window_start  timestamptz not null,
  request_count integer not null default 0 check (request_count >= 0),
  primary key (bucket, window_start)
);

create index rate_limit_buckets_window_idx on public.rate_limit_buckets (window_start);

create table public.email_log (
  id           uuid primary key default gen_random_uuid(),
  kind         text not null check (kind in (
                 'verification','password_reset','invitation','welcome','lead_notification',
                 'account_deleted','announcement')),
  recipient    text not null,
  provider_id  text,
  status       text not null default 'queued'
               check (status in ('queued','sent','failed','bounced','complained')),
  error_code   text,
  dedupe_key   text unique,
  workspace_id uuid references public.workspaces (id) on delete set null,
  created_at   timestamptz not null default now()
);

create index email_log_created_idx on public.email_log (created_at desc);

create table public.audit_logs (
  id            uuid primary key default gen_random_uuid(),
  actor_user_id uuid,
  workspace_id  uuid references public.workspaces (id) on delete set null,
  action        text not null check (char_length(action) between 1 and 100),
  target_type   text check (target_type is null or char_length(target_type) <= 50),
  target_id     text check (target_id is null or char_length(target_id) <= 100),
  metadata      jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  created_at    timestamptz not null default now()
);

create index audit_logs_workspace_created_idx on public.audit_logs (workspace_id, created_at desc);
create index audit_logs_actor_created_idx     on public.audit_logs (actor_user_id, created_at desc);

create table public.deletion_requests (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null,
  status     text not null default 'pending'
             check (status in ('pending','app_deleted','auth_deleted','failed')),
  attempts   integer not null default 0 check (attempts >= 0),
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index deletion_requests_open_uniq on public.deletion_requests (user_id)
  where status <> 'auth_deleted';
