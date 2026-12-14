-- A client can read the form they were invited to.
--
-- The original `forms_rw` policy only allowed workspace members, so a shared
-- client could not select the form row at all, and the join in the client portal
-- returned nothing. Reads now also allow `app.has_form_access`, which is true
-- only for the owner and the clients with a live permission. Writes stay
-- owner-only.

drop policy if exists forms_rw on public.forms;

create policy forms_select on public.forms
  for select to formivo_app
  using (app.is_workspace_member(workspace_id) or app.has_form_access(id));

create policy forms_insert on public.forms
  for insert to formivo_app
  with check (app.is_workspace_member(workspace_id));

create policy forms_update on public.forms
  for update to formivo_app
  using (app.is_workspace_member(workspace_id))
  with check (app.is_workspace_member(workspace_id));

create policy forms_delete on public.forms
  for delete to formivo_app
  using (app.is_workspace_member(workspace_id));
