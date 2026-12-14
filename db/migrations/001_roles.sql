-- Roles for the Formivo database.
-- Run as the project owner (neondb_owner) over the direct endpoint.
-- __APP_PASSWORD__ and __WORKER_PASSWORD__ are replaced by db/migrate.mjs.
--
-- neondb_owner is not a superuser. It can create a role with these attributes,
-- but it cannot alter the SUPERUSER attribute afterwards. So the attributes are
-- set once, at creation.

do $do$
begin
  if not exists (select 1 from pg_roles where rolname = 'formivo_app') then
    execute format(
      'create role formivo_app login password %L nosuperuser nocreatedb nocreaterole noinherit noreplication nobypassrls',
      '__APP_PASSWORD__');
  end if;

  if not exists (select 1 from pg_roles where rolname = 'formivo_worker') then
    execute format(
      'create role formivo_worker login password %L nosuperuser nocreatedb nocreaterole noinherit noreplication nobypassrls',
      '__WORKER_PASSWORD__');
  end if;
end
$do$;

grant usage on schema public to formivo_app, formivo_worker;
revoke all on schema neon_auth from formivo_app, formivo_worker;
