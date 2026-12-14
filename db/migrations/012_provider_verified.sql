-- Phase 9B: a provider-verified identity marks our own gate open.
--
-- Google returns a verified email address. The Managed Auth session reports
-- `emailVerified: true` only after Google confirmed it, so the server may record
-- that fact. This function never accepts a code and never verifies an address on
-- the client's word alone.
--
-- It is only reachable server-side, after the session check.

create or replace function public.mark_email_verified(p_user_id uuid)
returns void
language sql
security definer
set search_path = pg_catalog, public
as $fn$
  update public.profiles
     set email_verified_at = coalesce(email_verified_at, now()),
         verification_code_hash = null,
         verification_expires_at = null,
         verification_attempts = 0,
         updated_at = now()
   where user_id = p_user_id
$fn$;

revoke all on function public.mark_email_verified(uuid) from public;
grant execute on function public.mark_email_verified(uuid) to formivo_app;
