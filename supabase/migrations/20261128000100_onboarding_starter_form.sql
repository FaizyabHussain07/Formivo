-- Formivo: onboarding completion and a starter form for new workspaces.
--
-- Additive and non-destructive:
--   * adds `workspaces.tour_completed_at` so the welcome tour remembers it was
--     finished (null means it has not been completed or was restarted);
--   * adds `subscriptions.provider_updated_at` so out-of-order Polar deliveries can
--     be ignored instead of overwriting newer state;
--   * re-creates `app_private.initialize_developer_account` so it is race-safe and
--     gives a brand-new workspace exactly one starter form.
--
-- Existing workspaces and customers are untouched: the starter form is only created
-- in the same transaction that creates the workspace, and no existing row is
-- rewritten. The free plan allows one active form, so the starter form never exceeds
-- a limit.

alter table public.workspaces
  add column if not exists tour_completed_at timestamptz;

-- Existing workspaces already know how the product works. Marking them complete at
-- migration time means nobody gets an unrequested tour on their next visit; the tour
-- is opt-in again from Settings. Workspaces created afterwards start with null.
update public.workspaces
set tour_completed_at = now()
where tour_completed_at is null;

comment on column public.workspaces.tour_completed_at is
  'When the owner finished (or skipped) the dashboard welcome tour. Null = tour not completed.';

alter table public.subscriptions
  add column if not exists provider_updated_at timestamptz;

comment on column public.subscriptions.provider_updated_at is
  'Provider-side modified_at of the newest applied subscription event. Older deliveries are ignored.';

create or replace function app_private.initialize_developer_account(
  p_user_id uuid,
  p_email text,
  p_display_name text default null,
  p_workspace_name text default null
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_display text := btrim(coalesce(p_display_name, ''));
  v_workspace_name text := btrim(coalesce(p_workspace_name, ''));
  v_workspace_id uuid;
  v_slug text;
  v_created boolean := false;
  v_starter_form_id uuid;
begin
  if p_user_id is null or v_email = '' then
    raise exception 'INVALID_ARGUMENTS';
  end if;

  if v_display = '' then
    v_display := split_part(v_email, '@', 1);
  end if;
  if v_workspace_name = '' then
    v_workspace_name := v_display || '''s workspace';
  end if;
  v_workspace_name := left(v_workspace_name, 80);

  insert into public.profiles (id, display_name)
  values (p_user_id, left(v_display, 100))
  on conflict (id) do nothing;

  insert into public.account_roles (user_id, role)
  values (p_user_id, 'developer')
  on conflict (user_id, role) do nothing;

  select w.id into v_workspace_id
  from public.workspaces w
  where w.owner_user_id = p_user_id;

  if v_workspace_id is null then
    v_slug := regexp_replace(lower(v_workspace_name), '[^a-z0-9]+', '-', 'g');
    v_slug := trim(both '-' from v_slug);
    if v_slug = '' then
      v_slug := 'workspace';
    end if;
    v_slug := left(v_slug, 60) || '-' || substr(md5(v_email || gen_random_uuid()::text), 1, 6);

    -- Concurrent sign-ins both reach this point. The unique index on owner_user_id
    -- decides the winner, and the loser re-reads the winning row instead of failing.
    insert into public.workspaces (owner_user_id, name, slug)
    values (p_user_id, v_workspace_name, v_slug)
    on conflict (owner_user_id) do nothing
    returning id into v_workspace_id;
    v_created := v_workspace_id is not null;

    if v_workspace_id is null then
      select w.id into v_workspace_id
      from public.workspaces w
      where w.owner_user_id = p_user_id;
    end if;
  end if;

  if v_workspace_id is null then
    raise exception 'WORKSPACE_INIT_FAILED';
  end if;

  -- Starter form: created only alongside a new workspace, and only when the
  -- workspace has no form yet. The whole function is one transaction, so a
  -- workspace can never commit without its starter form or vice versa.
  if v_created then
    select f.id into v_starter_form_id
    from public.forms f
    where f.workspace_id = v_workspace_id
    order by f.created_at
    limit 1;

    if v_starter_form_id is null then
      insert into public.forms (workspace_id, name, description)
      values (
        v_workspace_id,
        'My First Form',
        'Starter form created with your workspace. Rename it, copy its endpoint from the Integration tab, or pause it when you no longer need it.'
      )
      returning id into v_starter_form_id;

      insert into public.audit_logs (
        actor_user_id, workspace_id, action, target_type, target_id, metadata
      )
      values (
        p_user_id,
        v_workspace_id,
        'form.created',
        'form',
        v_starter_form_id::text,
        jsonb_build_object('name', 'My First Form', 'source', 'onboarding')
      );
    end if;
  end if;

  return jsonb_build_object(
    'ok', true,
    'workspace_id', v_workspace_id,
    'workspace_created', v_created,
    'starter_form_id', v_starter_form_id
  );
end;
$$;

revoke execute on function app_private.initialize_developer_account(uuid, text, text, text)
  from public, anon, authenticated;
grant execute on function app_private.initialize_developer_account(uuid, text, text, text)
  to service_role;
