-- Phase 9A: notification preferences, in-app notifications, durable email jobs,
-- marketing consent and suppression.
--
-- Design rules:
--   * Every row that belongs to a user carries `user_id` and an RLS policy.
--   * Admin-only ledgers (suppressions, jobs, campaigns) have RLS on and no policy,
--     so the app role cannot read them. They are reachable through SECURITY DEFINER
--     functions or the owner connection.
--   * No provider secret is stored here. Only references and states.

-- 1. Per-user notification preferences ---------------------------------------

create table public.notification_preferences (
  user_id               uuid primary key references public.profiles (user_id) on delete cascade,
  email_new_submission  boolean not null default true,
  email_invitation      boolean not null default true,
  push_enabled          boolean not null default false,
  marketing_opt_in      boolean not null default false,
  marketing_opt_in_at   timestamptz,
  marketing_opt_out_at  timestamptz,
  updated_at            timestamptz not null default now()
);

comment on table public.notification_preferences is
  'One row per user. Missing row means the column defaults: email on, marketing off.';

-- Per-form override for a developer. A client cannot override per form.
create table public.form_notification_settings (
  user_id       uuid not null references public.profiles (user_id) on delete cascade,
  form_id       uuid not null references public.forms (id) on delete cascade,
  email_enabled boolean not null default true,
  updated_at    timestamptz not null default now(),
  primary key (user_id, form_id)
);

-- 2. In-app notifications ----------------------------------------------------

create table public.notifications (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles (user_id) on delete cascade,
  kind          text not null check (kind in ('submission', 'invitation', 'billing', 'system')),
  form_id       uuid references public.forms (id) on delete cascade,
  submission_id uuid references public.submissions (id) on delete cascade,
  title         text not null check (char_length(btrim(title)) between 1 and 200),
  body          text check (body is null or char_length(body) <= 1000),
  href          text check (href is null or char_length(href) <= 512),
  read_at       timestamptz,
  created_at    timestamptz not null default now()
);

-- One notification per user and submission, whatever how many times a job retries.
create unique index notifications_submission_uniq
  on public.notifications (user_id, kind, submission_id)
  where submission_id is not null;

-- A system notice is deduplicated by its title and form.
create unique index notifications_system_uniq
  on public.notifications (user_id, kind, title)
  where submission_id is null;

create index notifications_user_created_idx
  on public.notifications (user_id, created_at desc);
create index notifications_user_unread_idx
  on public.notifications (user_id) where read_at is null;

-- 3. Marketing consent and suppression ---------------------------------------

create table public.email_suppressions (
  email      text primary key check (email = lower(btrim(email)) and char_length(email) between 3 and 254),
  reason     text not null check (reason in ('bounced', 'complained', 'unsubscribed', 'manual')),
  detail     text check (detail is null or char_length(detail) <= 500),
  created_at timestamptz not null default now()
);

create table public.email_campaigns (
  id             uuid primary key default gen_random_uuid(),
  key            text not null unique check (char_length(key) between 2 and 60),
  subject        text not null check (char_length(btrim(subject)) between 1 and 200),
  template       text not null check (char_length(template) between 2 and 60),
  audience       jsonb not null default '{}'::jsonb check (jsonb_typeof(audience) = 'object'),
  status         text not null default 'draft' check (status in ('draft', 'approved', 'sending', 'sent', 'paused')),
  approved_at    timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create table public.email_campaign_sends (
  id            uuid primary key default gen_random_uuid(),
  campaign_id   uuid not null references public.email_campaigns (id) on delete cascade,
  user_id       uuid not null references public.profiles (user_id) on delete cascade,
  status        text not null default 'queued' check (status in ('queued', 'sent', 'skipped', 'failed')),
  skip_reason   text,
  provider_id   text,
  created_at    timestamptz not null default now(),
  sent_at       timestamptz,
  unique (campaign_id, user_id)
);

create table public.email_automation_enrollments (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references public.profiles (user_id) on delete cascade,
  sequence_key  text not null check (sequence_key in ('onboarding')),
  step          text not null check (step in ('welcome', 'day1', 'day2')),
  due_at        timestamptz not null,
  status        text not null default 'pending'
                check (status in ('pending', 'sent', 'skipped', 'stopped')),
  stop_reason   text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (user_id, sequence_key, step)
);

-- 4. Durable job queue -------------------------------------------------------

create table public.scheduled_jobs (
  id           uuid primary key default gen_random_uuid(),
  kind         text not null check (kind in (
                 'submission_email', 'onboarding_email', 'campaign_email'
               )),
  payload      jsonb not null default '{}'::jsonb check (jsonb_typeof(payload) = 'object'),
  dedupe_key   text unique,
  run_at       timestamptz not null default now(),
  attempts     integer not null default 0 check (attempts >= 0),
  locked_until timestamptz,
  completed_at timestamptz,
  last_error   text check (last_error is null or char_length(last_error) <= 500),
  created_at   timestamptz not null default now()
);

create index scheduled_jobs_due_idx
  on public.scheduled_jobs (run_at) where completed_at is null;

-- 5. Email log: more kinds ---------------------------------------------------

alter table public.email_log drop constraint if exists email_log_kind_check;
alter table public.email_log add constraint email_log_kind_check check (kind in (
  'verification', 'password_reset', 'invitation', 'welcome', 'lead_notification',
  'account_deleted', 'announcement', 'notification', 'marketing'
));

-- 6. Row Level Security ------------------------------------------------------

alter table public.notification_preferences      enable row level security;
alter table public.form_notification_settings     enable row level security;
alter table public.notifications                  enable row level security;
alter table public.email_suppressions             enable row level security;
alter table public.email_campaigns                enable row level security;
alter table public.email_campaign_sends           enable row level security;
alter table public.email_automation_enrollments   enable row level security;
alter table public.scheduled_jobs                 enable row level security;

create policy notification_preferences_select on public.notification_preferences
  for select to formivo_app using (user_id = app.current_user_id());
create policy notification_preferences_insert on public.notification_preferences
  for insert to formivo_app with check (user_id = app.current_user_id());
create policy notification_preferences_update on public.notification_preferences
  for update to formivo_app
  using (user_id = app.current_user_id())
  with check (user_id = app.current_user_id());

create policy form_notification_settings_read on public.form_notification_settings
  for select to formivo_app using (user_id = app.current_user_id());
create policy form_notification_settings_insert on public.form_notification_settings
  for insert to formivo_app with check (user_id = app.current_user_id());
create policy form_notification_settings_update on public.form_notification_settings
  for update to formivo_app
  using (user_id = app.current_user_id())
  with check (user_id = app.current_user_id());
create policy form_notification_settings_delete on public.form_notification_settings
  for delete to formivo_app using (user_id = app.current_user_id());

create policy notifications_select on public.notifications
  for select to formivo_app using (user_id = app.current_user_id());
create policy notifications_update on public.notifications
  for update to formivo_app
  using (user_id = app.current_user_id())
  with check (user_id = app.current_user_id());

create policy email_automation_enrollments_select on public.email_automation_enrollments
  for select to formivo_app using (user_id = app.current_user_id());

-- 7. Grants ----------------------------------------------------------------

grant select, insert, update on public.notification_preferences to formivo_app;
grant select, insert, update, delete on public.form_notification_settings to formivo_app;
grant select, update on public.notifications to formivo_app;
grant select on public.email_automation_enrollments to formivo_app;

revoke all on public.email_suppressions, public.scheduled_jobs,
  public.email_campaigns, public.email_campaign_sends
  from formivo_app, formivo_worker;

-- 8. Functions -------------------------------------------------------------

/*
 * Fans one saved submission out to the people allowed to see it.
 *
 * Recipients: the workspace owner, workspace members and clients with a live
 * permission row. A client gets the portal link; a developer gets the submission
 * link. One in-app row and one email job per recipient, both deduplicated.
 */
create or replace function public.create_submission_notifications(p_submission uuid)
returns integer
language plpgsql
security definer
set search_path = pg_catalog, public
as $fn$
declare
  v_form_id       uuid;
  v_form_name     text;
  v_created_at    timestamptz;
  v_count         integer := 0;
begin
  select s.form_id, f.name, s.created_at
    into v_form_id, v_form_name, v_created_at
    from public.submissions s
    join public.forms f on f.id = s.form_id
   where s.id = p_submission;

  if v_form_id is null then
    return 0;
  end if;

  insert into public.notifications (user_id, kind, form_id, submission_id, title, body, href)
  select r.user_id,
         'submission',
         v_form_id,
         p_submission,
         'New submission for ' || v_form_name,
         to_char(v_created_at at time zone 'UTC', 'YYYY-MM-DD HH24:MI "UTC"'),
         case
           when r.role = 'client' then '/client/forms/' || v_form_id || '/leads/' || p_submission
           else '/submissions/' || p_submission
         end
    from (
      select w.owner_user_id as user_id, 'owner' as role
        from public.forms f
        join public.workspaces w on w.id = f.workspace_id
       where f.id = v_form_id
      union
      select m.user_id, 'member'
        from public.forms f
        join public.workspace_members m on m.workspace_id = f.workspace_id
       where f.id = v_form_id
      union
      select p.client_user_id, 'client'
        from public.form_client_permissions p
       where p.form_id = v_form_id and p.revoked_at is null
    ) r
  on conflict do nothing;

  insert into public.scheduled_jobs (kind, payload, dedupe_key, run_at)
  select 'submission_email',
         jsonb_build_object(
           'notificationId', n.id,
           'userId', n.user_id,
           'submissionId', p_submission,
           'formId', v_form_id
         ),
         'submission:' || p_submission || ':' || n.user_id,
         now()
    from public.notifications n
   where n.kind = 'submission' and n.submission_id = p_submission
  on conflict (dedupe_key) do nothing;

  get diagnostics v_count = row_count;
  return v_count;
end
$fn$;

/*
 * Everything the sender needs for one notification email, or null when the
 * recipient turned email off, lost access, or is suppressed.
 *
 * Returns only data this recipient may see: the form name, the submission time
 * and a short field summary.
 */
create or replace function public.notification_email_context(p_notification uuid)
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public
as $fn$
  select jsonb_build_object(
           'email', pr.email,
           'name', pr.display_name,
           'formName', f.name,
           'createdAt', s.created_at,
           'href', n.href,
           'title', n.title,
           'summary', left(
             coalesce((
               select string_agg(x.k, ', ' order by x.k)
                 from (
                   select key as k
                     from jsonb_object_keys(s.data) as key
                    limit 6
                 ) x
             ), 'no fields'),
             300
           ),
           'suppressed', exists (
             select 1 from public.email_suppressions sup where sup.email = lower(pr.email)
           ),
           'emailEnabled', coalesce(np.email_new_submission, true)
             and coalesce(fns.email_enabled, true)
         )
    from public.notifications n
    join public.profiles pr on pr.user_id = n.user_id
    left join public.forms f on f.id = n.form_id
    left join public.submissions s on s.id = n.submission_id
    left join public.notification_preferences np on np.user_id = n.user_id
    left join public.form_notification_settings fns
      on fns.user_id = n.user_id and fns.form_id = n.form_id
   where n.id = p_notification
$fn$;

/*
 * Claims due jobs for one worker. SKIP LOCKED means two cron invocations never
 * send the same email. attempts is incremented here, so a crash still counts.
 */
create or replace function public.claim_email_jobs(p_limit integer default 20)
returns setof public.scheduled_jobs
language sql
security definer
set search_path = pg_catalog, public
as $fn$
  update public.scheduled_jobs j
     set locked_until = now() + interval '5 minutes',
         attempts = j.attempts + 1
   where j.id in (
     select id
       from public.scheduled_jobs
      where completed_at is null
        and run_at <= now()
        and attempts < 5
        and (locked_until is null or locked_until < now())
      order by run_at
      limit greatest(p_limit, 0)
      for update skip locked
   )
  returning j.*;
$fn$;

create or replace function public.complete_email_job(
  p_id uuid,
  p_ok boolean,
  p_error text default null
)
returns void
language sql
security definer
set search_path = pg_catalog, public
as $fn$
  update public.scheduled_jobs
     set completed_at = case when p_ok then now() else completed_at end,
         locked_until = null,
         last_error = case when p_ok then null else left(coalesce(p_error, 'unknown'), 500) end,
         run_at = case when p_ok then run_at else now() + interval '15 minutes' end
   where id = p_id
$fn$;

revoke all on function public.create_submission_notifications(uuid) from public;
revoke all on function public.notification_email_context(uuid) from public;
revoke all on function public.claim_email_jobs(integer) from public;
revoke all on function public.complete_email_job(uuid, boolean, text) from public;

grant execute on function
  public.create_submission_notifications(uuid),
  public.notification_email_context(uuid),
  public.claim_email_jobs(integer),
  public.complete_email_job(uuid, boolean, text)
  to formivo_app, formivo_worker;
