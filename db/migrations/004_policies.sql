-- Row Level Security. Every tenant table has a policy. A table with workspace_id
-- and no policy fails CI (tests/db/schema.test.ts).

alter table public.profiles                enable row level security;
alter table public.account_roles           enable row level security;
alter table public.workspaces              enable row level security;
alter table public.workspace_members       enable row level security;
alter table public.forms                   enable row level security;
alter table public.submissions             enable row level security;
alter table public.client_invitations      enable row level security;
alter table public.form_client_permissions enable row level security;
alter table public.subscriptions           enable row level security;
alter table public.usage_periods           enable row level security;
alter table public.email_log               enable row level security;
alter table public.audit_logs              enable row level security;
alter table public.deletion_requests       enable row level security;

create policy profiles_select on public.profiles
  for select to formivo_app
  using (app.can_view_profile(user_id));

create policy profiles_update on public.profiles
  for update to formivo_app
  using (user_id = app.current_user_id())
  with check (user_id = app.current_user_id());

create policy account_roles_select on public.account_roles
  for select to formivo_app
  using (user_id = app.current_user_id());

create policy workspaces_rw on public.workspaces
  for all to formivo_app
  using (app.is_workspace_member(id))
  with check (owner_user_id = app.current_user_id());

create policy workspace_members_rw on public.workspace_members
  for all to formivo_app
  using (user_id = app.current_user_id() or app.is_workspace_member(workspace_id))
  with check (app.is_workspace_member(workspace_id));

create policy forms_rw on public.forms
  for all to formivo_app
  using (app.is_workspace_member(workspace_id))
  with check (app.is_workspace_member(workspace_id));

create policy submissions_select on public.submissions
  for select to formivo_app
  using (app.has_form_access(form_id));

create policy submissions_insert on public.submissions
  for insert to formivo_app
  with check (app.has_form_access(form_id));

create policy submissions_update on public.submissions
  for update to formivo_app
  using (app.has_form_access(form_id))
  with check (app.has_form_access(form_id));

create policy usage_periods_rw on public.usage_periods
  for all to formivo_app
  using (app.is_workspace_member(workspace_id))
  with check (app.is_workspace_member(workspace_id));

create policy subscriptions_rw on public.subscriptions
  for all to formivo_app
  using (app.is_workspace_member(workspace_id))
  with check (app.is_workspace_member(workspace_id));

create policy client_invitations_rw on public.client_invitations
  for all to formivo_app
  using (invited_by_user_id = app.current_user_id() or app.has_form_access(form_id))
  with check (app.has_form_access(form_id));

create policy form_client_permissions_select on public.form_client_permissions
  for select to formivo_app
  using (client_user_id = app.current_user_id() or app.has_form_access(form_id));

create policy form_client_permissions_write on public.form_client_permissions
  for insert to formivo_app
  with check (app.has_form_access(form_id));

create policy form_client_permissions_update on public.form_client_permissions
  for update to formivo_app
  using (app.has_form_access(form_id))
  with check (app.has_form_access(form_id));

create policy form_client_permissions_delete on public.form_client_permissions
  for delete to formivo_app
  using (app.has_form_access(form_id));

create policy email_log_select on public.email_log
  for select to formivo_app
  using (workspace_id is null or app.is_workspace_member(workspace_id));

create policy email_log_insert on public.email_log
  for insert to formivo_app
  with check (true);

create policy audit_logs_insert on public.audit_logs
  for insert to formivo_app
  with check (actor_user_id = app.current_user_id() or actor_user_id is null);

create policy deletion_requests_select on public.deletion_requests
  for select to formivo_app
  using (user_id = app.current_user_id());

create policy deletion_requests_insert on public.deletion_requests
  for insert to formivo_app
  with check (user_id = app.current_user_id());

create policy deletion_requests_update on public.deletion_requests
  for update to formivo_app
  using (user_id = app.current_user_id())
  with check (user_id = app.current_user_id());
