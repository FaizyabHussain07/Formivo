-- Phase 9D: live activity feed, read through Neon Realtime.
--
-- Realtime rejects subscriptions on tables with row level security, so this table
-- keeps RLS off on purpose. Access is controlled by the sealed query instead: the
-- server seals it with the signed-in developer's workspace id, and the browser can
-- only subscribe to that sealed query, never edit its SQL or its parameter.
--
-- Writes still go through the server action, which resolves the workspace from the
-- session. No client can choose a workspace id.

create table if not exists public.live_activity (
  id           uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  body         text not null check (char_length(body) between 1 and 280),
  created_at   timestamptz not null default now()
);

create index if not exists live_activity_workspace_created_idx
  on public.live_activity (workspace_id, created_at desc, id desc);

grant select, insert on public.live_activity to formivo_app;
