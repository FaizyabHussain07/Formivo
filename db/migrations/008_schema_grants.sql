-- Helper functions live in the `app` schema. The RLS policies call them, so the
-- app role needs USAGE on that schema. Without this grant every policy fails
-- with "permission denied for schema app".
--
-- PUBLIC loses the default USAGE so only the two service roles can reach it.

revoke all on schema app from public;

grant usage on schema app to formivo_app, formivo_worker;
grant execute on all functions in schema app to formivo_app, formivo_worker;
