-- Grants. Least privilege: the app role owns nothing and sees only what it needs.

revoke all on all tables in schema public from formivo_app, formivo_worker;

grant select, update on public.profiles to formivo_app;
grant select on public.account_roles to formivo_app;
grant select, insert, update on public.workspaces to formivo_app;
grant select, insert, update, delete on public.workspace_members to formivo_app;
grant select, insert, update on public.forms to formivo_app;
grant select, insert, update on public.submissions to formivo_app;
grant select, insert, update, delete on public.client_invitations to formivo_app;
grant select, insert, update, delete on public.form_client_permissions to formivo_app;
grant select, insert, update on public.subscriptions to formivo_app;
grant select, insert, update on public.usage_periods to formivo_app;
grant select, insert on public.email_log to formivo_app;
grant insert on public.audit_logs to formivo_app;
grant select, insert, update on public.deletion_requests to formivo_app;

-- Never granted to the app role: audit history reads, rate limit rows,
-- webhook events, idempotency rows. They are reachable only through functions.
revoke all on public.audit_logs, public.rate_limit_buckets, public.webhook_events,
  public.submission_idempotency from formivo_app;

grant insert on public.audit_logs to formivo_app;

grant select, insert, update on public.webhook_events to formivo_worker;

revoke all on all functions in schema public from public;
revoke all on all functions in schema app from public;

grant execute on function
  public.bootstrap_developer(uuid, text, text),
  public.bootstrap_client(uuid, text, text),
  public.has_pending_invitation(text),
  public.get_form_intake_policy(uuid),
  public.record_submission(uuid, timestamptz, timestamptz, integer, jsonb, text, jsonb, text),
  public.consume_rate_limit(text, timestamptz, integer),
  public.claim_idempotency(uuid, text, text),
  public.complete_idempotency(uuid, text, uuid),
  public.release_idempotency(uuid, text),
  public.find_invitation_by_token(text),
  public.accept_client_invitation(text, uuid, text, integer),
  public.delete_account_data(uuid)
  to formivo_app;

grant execute on function
  public.resolve_workspace_for_billing(text, text),
  public.apply_subscription_state(uuid, text, text, text, text, text, text, timestamptz, timestamptz, boolean, timestamptz),
  public.consume_rate_limit(text, timestamptz, integer)
  to formivo_worker;

grant execute on all functions in schema app to formivo_app;
