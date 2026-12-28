-- Optional Supabase schema for JomA+ SPM Cloud Sync
-- Apply inside Supabase SQL Editor whenever you want multi-device cloud persistence.

create table if not exists public.joma_progress (
  device_id text primary key,
  user_id uuid references auth.users(id) on delete cascade,
  xp integer not null default 0,
  streak integer not null default 0,
  best_streak integer not null default 0,
  answered integer not null default 0,
  correct integer not null default 0,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create index if not exists idx_joma_progress_user_id on public.joma_progress(user_id);

alter table public.joma_progress enable row level security;

-- Production policy (RECOMMENDED once you enable Supabase Auth / Google Sign-In):
-- create policy "Users manage only their own progress"
--   on public.joma_progress
--   for all
--   to authenticated
--   using ((select auth.uid()) = user_id)
--   with check ((select auth.uid()) = user_id);

-- Quick anonymous hackathon demo policy (remove once Supabase Auth is enabled):
create policy "Demo device-scoped progress access"
  on public.joma_progress
  for all
  to anon, authenticated
  using (user_id is null)
  with check (user_id is null);
