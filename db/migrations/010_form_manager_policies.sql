-- A shared client reads a form; only the workspace owns it.
--
-- `has_form_access` is true for the owner and for invited clients, which is the
-- right test for reads. It is the wrong test for writes: a client is read-only.
-- These policies therefore use `is_form_manager`, which is true only for the
-- workspace owner or a workspace member.

create or replace function app.is_form_manager(f uuid) returns boolean
language sql stable security definer
set search_path = pg_catalog, public
as $fn$
  select exists (
    select 1
      from public.forms fm
      join public.workspaces w on w.id = fm.workspace_id
     where fm.id = f
       and (
         w.owner_user_id = app.current_user_id()
         or exists (
           select 1 from public.workspace_members m
            where m.workspace_id = w.id and m.user_id = app.current_user_id()
         )
       )
  )
$fn$;

revoke all on function app.is_form_manager(uuid) from public;
grant execute on function app.is_form_manager(uuid) to formivo_app, formivo_worker;

drop policy if exists submissions_insert on public.submissions;
create policy submissions_insert on public.submissions
  for insert to formivo_app
  with check (app.is_form_manager(form_id));

drop policy if exists submissions_update on public.submissions;
create policy submissions_update on public.submissions
  for update to formivo_app
  using (app.is_form_manager(form_id))
  with check (app.is_form_manager(form_id));

-- Clients never need the invitation ledger; the invite page reads a single row
-- through public.find_invitation_by_token().
drop policy if exists client_invitations_rw on public.client_invitations;

create policy client_invitations_select on public.client_invitations
  for select to formivo_app
  using (invited_by_user_id = app.current_user_id() or app.is_form_manager(form_id));

create policy client_invitations_insert on public.client_invitations
  for insert to formivo_app
  with check (app.is_form_manager(form_id));

create policy client_invitations_update on public.client_invitations
  for update to formivo_app
  using (app.is_form_manager(form_id))
  with check (app.is_form_manager(form_id));

create policy client_invitations_delete on public.client_invitations
  for delete to formivo_app
  using (app.is_form_manager(form_id));

-- Granting or revoking client access is a workspace decision, never a client one.
drop policy if exists form_client_permissions_write on public.form_client_permissions;
create policy form_client_permissions_write on public.form_client_permissions
  for insert to formivo_app
  with check (app.is_form_manager(form_id));

drop policy if exists form_client_permissions_update on public.form_client_permissions;
create policy form_client_permissions_update on public.form_client_permissions
  for update to formivo_app
  using (app.is_form_manager(form_id))
  with check (app.is_form_manager(form_id));

drop policy if exists form_client_permissions_delete on public.form_client_permissions;
create policy form_client_permissions_delete on public.form_client_permissions
  for delete to formivo_app
  using (app.is_form_manager(form_id));
