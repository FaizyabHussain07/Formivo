-- Helper, bootstrap and exception-path functions.
-- Every SECURITY DEFINER function sets a fixed search_path and revokes PUBLIC execute
-- in 005_grants.sql. These are the only paths that work without tenant context.

create schema if not exists app;

create or replace function app.current_user_id() returns uuid
language sql stable
as $fn$ select nullif(current_setting('app.user_id', true), '')::uuid $fn$;

create or replace function app.is_workspace_member(ws uuid) returns boolean
language sql stable security definer
set search_path = pg_catalog, public
as $fn$
  select exists (
    select 1 from public.workspaces w
    where w.id = ws and w.owner_user_id = app.current_user_id()
  ) or exists (
    select 1 from public.workspace_members m
    where m.workspace_id = ws and m.user_id = app.current_user_id()
  );
$fn$;

create or replace function app.has_form_access(f uuid) returns boolean
language sql stable security definer
set search_path = pg_catalog, public
as $fn$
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
$fn$;

-- A developer may see the name and email of a client who holds access to their form.
create or replace function app.can_view_profile(target uuid) returns boolean
language sql stable security definer
set search_path = pg_catalog, public
as $fn$
  select target = app.current_user_id()
  or exists (
    select 1
    from public.form_client_permissions p
    join public.forms fm on fm.id = p.form_id
    join public.workspaces w on w.id = fm.workspace_id
    where p.client_user_id = target
      and p.revoked_at is null
      and w.owner_user_id = app.current_user_id()
  );
$fn$;

-- ---------------------------------------------------------------- bootstrap

create or replace function public.bootstrap_developer(
  p_user_id      uuid,
  p_email        text,
  p_display_name text
) returns uuid
language plpgsql security definer
set search_path = pg_catalog, public
as $fn$
declare
  v_display text;
  v_workspace uuid;
begin
  v_display := left(
    coalesce(nullif(btrim(p_display_name), ''), split_part(p_email, '@', 1), 'Developer'),
    100);

  insert into public.profiles (user_id, email, display_name)
  values (p_user_id, lower(btrim(p_email)), v_display)
  on conflict (user_id) do update
    set email = excluded.email,
        display_name = case
          when public.profiles.display_name = '' then excluded.display_name
          else public.profiles.display_name
        end,
        updated_at = now();

  insert into public.account_roles (user_id, role)
  values (p_user_id, 'developer')
  on conflict do nothing;

  select id into v_workspace from public.workspaces where owner_user_id = p_user_id;

  if v_workspace is null then
    insert into public.workspaces (owner_user_id, name)
    values (p_user_id, left(v_display || ' workspace', 80))
    returning id into v_workspace;

    insert into public.workspace_members (workspace_id, user_id, role)
    values (v_workspace, p_user_id, 'owner')
    on conflict do nothing;

    insert into public.subscriptions (workspace_id, user_id, plan_key)
    values (v_workspace, p_user_id, 'free')
    on conflict (workspace_id) do nothing;
  end if;

  return v_workspace;
end
$fn$;

create or replace function public.bootstrap_client(
  p_user_id      uuid,
  p_email        text,
  p_display_name text
) returns void
language plpgsql security definer
set search_path = pg_catalog, public
as $fn$
declare v_display text;
begin
  v_display := left(
    coalesce(nullif(btrim(p_display_name), ''), split_part(p_email, '@', 1), 'Client'),
    100);

  insert into public.profiles (user_id, email, display_name)
  values (p_user_id, lower(btrim(p_email)), v_display)
  on conflict (user_id) do update
    set email = excluded.email, updated_at = now();

  insert into public.account_roles (user_id, role)
  values (p_user_id, 'client')
  on conflict do nothing;
end
$fn$;

create or replace function public.has_pending_invitation(p_email text) returns boolean
language sql stable security definer
set search_path = pg_catalog, public
as $fn$
  select exists (
    select 1 from public.client_invitations
    where invited_email = lower(btrim(p_email))
      and status = 'pending'
      and expires_at > now()
  );
$fn$;

-- ------------------------------------------------------------- public intake

-- The minimum a public endpoint needs to accept a submission. No tenant data.
create or replace function public.get_form_intake_policy(p_form_id uuid)
returns jsonb
language sql stable security definer
set search_path = pg_catalog, public
as $fn$
  select jsonb_build_object(
    'form_id', f.id,
    'workspace_id', f.workspace_id,
    'form_name', f.name,
    'status', f.status,
    'allowed_origins', to_jsonb(f.allowed_origins),
    'notification_email', f.notification_email,
    'plan_key', coalesce(s.plan_key, 'free'),
    'plan_status', coalesce(s.status, 'active'),
    'period_start', s.current_period_start,
    'period_end', s.current_period_end
  )
  from public.forms f
  left join public.subscriptions s on s.workspace_id = f.workspace_id
  where f.id = p_form_id
$fn$;

create or replace function public.record_submission(
  p_form_id       uuid,
  p_period_start  timestamptz,
  p_period_end    timestamptz,
  p_max           integer,
  p_data          jsonb,
  p_source_origin text,
  p_metadata      jsonb,
  p_search_text   text
) returns jsonb
language plpgsql security definer
set search_path = pg_catalog, public
as $fn$
declare
  v_workspace uuid;
  v_status    text;
  v_count     integer;
  v_id        uuid;
begin
  select workspace_id, status into v_workspace, v_status
  from public.forms where id = p_form_id;

  if v_workspace is null then
    raise exception 'FORM_NOT_FOUND' using errcode = 'P0002';
  end if;
  if v_status <> 'active' then
    raise exception 'FORM_INACTIVE' using errcode = 'P0001';
  end if;

  insert into public.usage_periods (workspace_id, period_start, period_end, submission_count)
  values (v_workspace, p_period_start, p_period_end, 0)
  on conflict (workspace_id, period_start, period_end) do nothing;

  update public.usage_periods
     set submission_count = submission_count + 1, updated_at = now()
   where workspace_id = v_workspace
     and period_start = p_period_start
     and period_end = p_period_end
     and submission_count < p_max
  returning submission_count into v_count;

  if v_count is null then
    raise exception 'QUOTA_EXCEEDED' using errcode = 'P0001';
  end if;

  insert into public.submissions (form_id, data, metadata, source_origin, search_text)
  values (p_form_id, p_data, coalesce(p_metadata, '{}'::jsonb), p_source_origin, coalesce(p_search_text, ''))
  returning id into v_id;

  return jsonb_build_object(
    'submission_id', v_id,
    'usage_count', v_count,
    'usage_limit', p_max
  );
end
$fn$;

create or replace function public.consume_rate_limit(
  p_bucket       text,
  p_window_start timestamptz,
  p_limit        integer
) returns integer
language plpgsql security definer
set search_path = pg_catalog, public
as $fn$
declare v_count integer;
begin
  insert into public.rate_limit_buckets (bucket, window_start, request_count)
  values (p_bucket, p_window_start, 1)
  on conflict (bucket, window_start)
  do update set request_count = public.rate_limit_buckets.request_count + 1
  returning request_count into v_count;

  if v_count > p_limit then
    raise exception 'RATE_LIMITED' using errcode = 'P0001';
  end if;
  return v_count;
end
$fn$;

-- Idempotency without tenant context. Returns claimed, replay or conflict.
create or replace function public.claim_idempotency(
  p_form_id uuid,
  p_key     text,
  p_hash    text
) returns jsonb
language plpgsql security definer
set search_path = pg_catalog, public
as $fn$
declare v_row public.submission_idempotency;
begin
  select * into v_row from public.submission_idempotency
  where form_id = p_form_id and idempotency_key = p_key;

  if found then
    if v_row.request_hash <> p_hash then
      return jsonb_build_object('status', 'conflict');
    end if;
    if v_row.submission_id is null then
      return jsonb_build_object('status', 'conflict');
    end if;
    return jsonb_build_object('status', 'replay', 'submission_id', v_row.submission_id);
  end if;

  insert into public.submission_idempotency (form_id, idempotency_key, request_hash)
  values (p_form_id, p_key, p_hash)
  on conflict (form_id, idempotency_key) do nothing;

  select * into v_row from public.submission_idempotency
  where form_id = p_form_id and idempotency_key = p_key;

  if v_row.submission_id is not null then
    if v_row.request_hash <> p_hash then
      return jsonb_build_object('status', 'conflict');
    end if;
    return jsonb_build_object('status', 'replay', 'submission_id', v_row.submission_id);
  end if;

  if v_row.request_hash <> p_hash then
    return jsonb_build_object('status', 'conflict');
  end if;

  return jsonb_build_object('status', 'claimed');
end
$fn$;

create or replace function public.complete_idempotency(
  p_form_id      uuid,
  p_key          text,
  p_submission_id uuid
) returns void
language sql security definer
set search_path = pg_catalog, public
as $fn$
  update public.submission_idempotency
     set submission_id = p_submission_id
   where form_id = p_form_id
     and idempotency_key = p_key
     and submission_id is null
$fn$;

create or replace function public.release_idempotency(p_form_id uuid, p_key text) returns void
language sql security definer
set search_path = pg_catalog, public
as $fn$
  delete from public.submission_idempotency
   where form_id = p_form_id
     and idempotency_key = p_key
     and submission_id is null
$fn$;

-- -------------------------------------------------------------- invitations

-- Used by the public acceptance page before the visitor signs in.
create or replace function public.find_invitation_by_token(p_token_hash text)
returns jsonb
language sql stable security definer
set search_path = pg_catalog, public
as $fn$
  select jsonb_build_object(
    'invitation_id', i.id,
    'form_id', i.form_id,
    'form_name', f.name,
    'workspace_name', w.name,
    'email', i.invited_email,
    'status', i.status,
    'expires_at', i.expires_at
  )
  from public.client_invitations i
  join public.forms f on f.id = i.form_id
  join public.workspaces w on w.id = f.workspace_id
  where i.token_hash = p_token_hash
$fn$;

create or replace function public.accept_client_invitation(
  p_token_hash  text,
  p_user_id     uuid,
  p_user_email  text,
  p_max_viewers integer
) returns jsonb
language plpgsql security definer
set search_path = pg_catalog, public
as $fn$
declare
  v_inv    public.client_invitations;
  v_form   public.forms;
  v_count  integer;
  v_perm   uuid;
begin
  select * into v_inv from public.client_invitations
  where token_hash = p_token_hash for update;

  if not found then
    raise exception 'INVITATION_NOT_FOUND' using errcode = 'P0002';
  end if;
  if v_inv.status <> 'pending' then
    raise exception 'INVITATION_NOT_PENDING' using errcode = 'P0001';
  end if;
  if v_inv.expires_at <= now() then
    update public.client_invitations set status = 'expired' where id = v_inv.id;
    raise exception 'INVITATION_EXPIRED' using errcode = 'P0001';
  end if;
  if lower(btrim(p_user_email)) <> v_inv.invited_email then
    raise exception 'INVITATION_EMAIL_MISMATCH' using errcode = 'P0001';
  end if;

  select * into v_form from public.forms where id = v_inv.form_id;
  if not found then
    raise exception 'FORM_NOT_FOUND' using errcode = 'P0002';
  end if;

  select count(distinct client_user_id) into v_count
  from public.form_client_permissions
  where form_id = v_form.id and revoked_at is null and client_user_id <> p_user_id;

  if v_count >= p_max_viewers then
    raise exception 'VIEWER_LIMIT' using errcode = 'P0001';
  end if;

  insert into public.form_client_permissions (form_id, client_user_id, invitation_id)
  values (v_form.id, p_user_id, v_inv.id)
  on conflict (form_id, client_user_id) where revoked_at is null do nothing
  returning id into v_perm;

  update public.client_invitations
     set status = 'accepted', accepted_by_user_id = p_user_id, accepted_at = now()
   where id = v_inv.id;

  insert into public.account_roles (user_id, role) values (p_user_id, 'client')
  on conflict do nothing;

  insert into public.audit_logs (actor_user_id, workspace_id, action, target_type, target_id, metadata)
  values (p_user_id, v_form.workspace_id, 'invitation.accepted', 'form', v_form.id::text,
          jsonb_build_object('invitation_id', v_inv.id));

  return jsonb_build_object('form_id', v_form.id, 'permission_id', v_perm);
end
$fn$;

-- ---------------------------------------------------------------- billing

create or replace function public.resolve_workspace_for_billing(
  p_customer_id     text,
  p_subscription_id text
) returns uuid
language sql stable security definer
set search_path = pg_catalog, public
as $fn$
  select workspace_id from public.subscriptions
  where (p_subscription_id is not null and provider_subscription_id = p_subscription_id)
     or (p_customer_id is not null and provider_customer_id = p_customer_id)
  limit 1
$fn$;

create or replace function public.apply_subscription_state(
  p_workspace_id        uuid,
  p_plan_key            text,
  p_status              text,
  p_customer_id         text,
  p_subscription_id     text,
  p_product_id          text,
  p_billing_interval    text,
  p_period_start        timestamptz,
  p_period_end          timestamptz,
  p_cancel_at_period_end boolean,
  p_provider_updated_at timestamptz
) returns void
language plpgsql security definer
set search_path = pg_catalog, public
as $fn$
begin
  insert into public.subscriptions (
    workspace_id, plan_key, status, provider, provider_customer_id,
    provider_subscription_id, provider_product_id, billing_interval,
    current_period_start, current_period_end, cancel_at_period_end, provider_updated_at
  ) values (
    p_workspace_id, p_plan_key, p_status, 'polar', p_customer_id,
    p_subscription_id, p_product_id, p_billing_interval,
    p_period_start, p_period_end, coalesce(p_cancel_at_period_end, false), p_provider_updated_at
  )
  on conflict (workspace_id) do update
    set plan_key = excluded.plan_key,
        status = excluded.status,
        provider_customer_id = coalesce(excluded.provider_customer_id, public.subscriptions.provider_customer_id),
        provider_subscription_id = coalesce(excluded.provider_subscription_id, public.subscriptions.provider_subscription_id),
        provider_product_id = coalesce(excluded.provider_product_id, public.subscriptions.provider_product_id),
        billing_interval = coalesce(excluded.billing_interval, public.subscriptions.billing_interval),
        current_period_start = coalesce(excluded.current_period_start, public.subscriptions.current_period_start),
        current_period_end = coalesce(excluded.current_period_end, public.subscriptions.current_period_end),
        cancel_at_period_end = excluded.cancel_at_period_end,
        provider_updated_at = coalesce(excluded.provider_updated_at, public.subscriptions.provider_updated_at),
        updated_at = now();
end
$fn$;

-- ---------------------------------------------------------- account deletion

create or replace function public.delete_account_data(p_user_id uuid)
returns void
language plpgsql security definer
set search_path = pg_catalog, public
as $fn$
begin
  -- Audit rows are kept, but no longer link to a person or a workspace.
  update public.audit_logs
     set actor_user_id = null
   where actor_user_id = p_user_id;
  update public.audit_logs
     set workspace_id = null
   where workspace_id in (select id from public.workspaces where owner_user_id = p_user_id);

  delete from public.form_client_permissions where client_user_id = p_user_id;
  delete from public.client_invitations where invited_by_user_id = p_user_id;
  update public.client_invitations set accepted_by_user_id = null where accepted_by_user_id = p_user_id;

  delete from public.workspaces where owner_user_id = p_user_id;

  delete from public.account_roles where user_id = p_user_id;
  delete from public.profiles where user_id = p_user_id;
end
$fn$;
