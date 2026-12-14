-- Workspace limits without tenant context.
--
-- These three functions return plan numbers and counts, never submission content.
-- They exist so the intake endpoint and the plan-limit enforcer do not need a
-- signed-in user. The app role can read only what a limits check needs.

create or replace function public.workspace_entitlements(p_workspace_id uuid)
returns jsonb
language sql stable security definer
set search_path = pg_catalog, public
as $fn$
  select jsonb_build_object(
    'plan_key', coalesce(s.plan_key, 'free'),
    'status', coalesce(s.status, 'active'),
    'cancel_at_period_end', coalesce(s.cancel_at_period_end, false),
    'current_period_start', s.current_period_start,
    'current_period_end', s.current_period_end,
    'canceled_at', s.canceled_at,
    'ended_at', s.ended_at,
    'billing_interval', s.billing_interval,
    'provider_subscription_id', s.provider_subscription_id,
    'provider_customer_id', s.provider_customer_id,
    'provider_product_id', s.provider_product_id,
    'price_id', s.price_id,
    'active_forms', (select count(*) from public.forms f
                      where f.workspace_id = p_workspace_id and f.status = 'active'),
    'viewers', (select count(distinct p.client_user_id) from public.form_client_permissions p
                 join public.forms f on f.id = p.form_id
                where f.workspace_id = p_workspace_id and p.revoked_at is null),
    'monthly_usage', coalesce((
      select up.submission_count from public.usage_periods up
       where up.workspace_id = p_workspace_id
         and up.period_start <= now() and up.period_end > now()
       order by up.period_start desc limit 1), 0)
  )
  from (select 1) one
  left join public.subscriptions s on s.workspace_id = p_workspace_id
$fn$;

create or replace function public.enforce_active_form_limit(
  p_workspace_id uuid,
  p_allowed      integer
) returns jsonb
language plpgsql security definer
set search_path = pg_catalog, public
as $fn$
declare
  v_paused jsonb;
begin
  with surplus as (
    select id, name from public.forms
     where workspace_id = p_workspace_id and status = 'active'
     order by created_at asc
     offset greatest(p_allowed, 0)
  ), updated as (
    update public.forms f
       set status = 'paused', updated_at = now()
      from surplus s
     where f.id = s.id
    returning f.id, f.name
  )
  select coalesce(jsonb_agg(jsonb_build_object('id', id, 'name', name)), '[]'::jsonb)
    into v_paused
    from updated;

  insert into public.audit_logs (workspace_id, action, target_type, metadata)
  select p_workspace_id, 'form.paused_plan_limit', 'workspace',
         jsonb_build_object('allowed', p_allowed, 'paused', jsonb_array_length(v_paused));

  return jsonb_build_object('paused', v_paused);
end
$fn$;

create or replace function public.assert_can_activate_form(
  p_workspace_id uuid,
  p_form_id      uuid,
  p_allowed      integer
) returns void
language plpgsql security definer
set search_path = pg_catalog, public
as $fn$
declare v_active integer; v_this_active boolean;
begin
  select status = 'active' into v_this_active from public.forms
   where id = p_form_id and workspace_id = p_workspace_id;

  if v_this_active then return; end if;

  select count(*) into v_active from public.forms
   where workspace_id = p_workspace_id and status = 'active';

  if v_active >= p_allowed then
    raise exception 'PLAN_LIMIT_REACHED' using errcode = 'P0001';
  end if;
end
$fn$;

-- Plan caps stay in TypeScript (src/lib/billing/plans.ts); this only exposes a
-- plan key so the intake path can map it to a cap.

revoke all on function public.workspace_entitlements(uuid) from public;
revoke all on function public.enforce_active_form_limit(uuid, integer) from public;
revoke all on function public.assert_can_activate_form(uuid, uuid, integer) from public;

grant execute on function public.workspace_entitlements(uuid) to formivo_app;
grant execute on function public.enforce_active_form_limit(uuid, integer) to formivo_app;
grant execute on function public.assert_can_activate_form(uuid, uuid, integer) to formivo_app;
