-- Email verification owned by Formivo (not by the managed auth schema).
-- A six-digit code is issued by the app, sent with Resend, and only its hash is
-- stored. Neon Auth still holds the account; this table holds the proof we asked for.

alter table public.profiles
  add column if not exists email_verified_at        timestamptz,
  add column if not exists verification_code_hash   text,
  add column if not exists verification_expires_at  timestamptz,
  add column if not exists verification_attempts    integer not null default 0,
  add column if not exists verification_sent_at     timestamptz;

create or replace function public.issue_verification_code(
  p_user_id     uuid,
  p_code_hash   text,
  p_expires_at  timestamptz,
  p_cooldown    interval
) returns text
language plpgsql security definer
set search_path = pg_catalog, public
as $fn$
declare v_sent timestamptz; v_verified timestamptz;
begin
  select verification_sent_at, email_verified_at into v_sent, v_verified
  from public.profiles where user_id = p_user_id;

  if v_verified is not null then
    return 'verified';
  end if;
  if v_sent is not null and v_sent > now() - p_cooldown then
    return 'cooldown';
  end if;

  update public.profiles
     set verification_code_hash = p_code_hash,
         verification_expires_at = p_expires_at,
         verification_attempts = 0,
         verification_sent_at = now(),
         updated_at = now()
   where user_id = p_user_id;

  return 'ok';
end
$fn$;

create or replace function public.verify_email_code(
  p_user_id   uuid,
  p_code_hash text
) returns text
language plpgsql security definer
set search_path = pg_catalog, public
as $fn$
declare v public.profiles;
begin
  select * into v from public.profiles where user_id = p_user_id for update;
  if not found then
    return 'no_code';
  end if;
  if v.email_verified_at is not null then
    return 'ok';
  end if;
  if v.verification_code_hash is null or v.verification_expires_at is null then
    return 'no_code';
  end if;
  if v.verification_expires_at < now() then
    return 'expired';
  end if;
  if v.verification_attempts >= 5 then
    return 'attempts';
  end if;
  if v.verification_code_hash <> p_code_hash then
    update public.profiles
       set verification_attempts = verification_attempts + 1, updated_at = now()
     where user_id = p_user_id;
    return 'mismatch';
  end if;

  update public.profiles
     set email_verified_at = now(),
         verification_code_hash = null,
         verification_expires_at = null,
         verification_attempts = 0,
         updated_at = now()
   where user_id = p_user_id;

  return 'ok';
end
$fn$;

create or replace function public.is_email_verified(p_user_id uuid) returns boolean
language sql stable security definer
set search_path = pg_catalog, public
as $fn$
  select coalesce((select email_verified_at is not null from public.profiles where user_id = p_user_id), false)
$fn$;

revoke all on function public.issue_verification_code(uuid, text, timestamptz, interval) from public;
revoke all on function public.verify_email_code(uuid, text) from public;
revoke all on function public.is_email_verified(uuid) from public;

grant execute on function public.issue_verification_code(uuid, text, timestamptz, interval) to formivo_app;
grant execute on function public.verify_email_code(uuid, text) to formivo_app;
grant execute on function public.is_email_verified(uuid) to formivo_app;

-- The billing webhook writes through these two definer functions. The app role
-- reaches them without tenant context, and only them.
grant execute on function
  public.resolve_workspace_for_billing(text, text),
  public.apply_subscription_state(uuid, text, text, text, text, text, text, timestamptz, timestamptz, boolean, timestamptz)
  to formivo_app;
