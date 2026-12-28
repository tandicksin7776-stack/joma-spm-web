-- Optional Supabase schema for JomA+ SPM Cloud Sync
-- Apply inside Supabase SQL Editor whenever you want multi-device cloud persistence.

create table if not exists public.joma_progress (
  device_id text primary key,
  xp integer not null default 0,
  streak integer not null default 0,
  best_streak integer not null default 0,
  answered integer not null default 0,
  correct integer not null default 0,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.joma_progress enable row level security;

-- Demo/device-scoped policy (tighten to auth.uid() when adding Supabase Auth login)
create policy "Allow anon read/write own progress by device_id"
  on public.joma_progress
  for all
  using (true)
  with check (true);
