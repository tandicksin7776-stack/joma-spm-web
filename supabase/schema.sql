-- JomA+ SPM KSSM: Cloud Sync & Township/School Community Leaderboard
-- Hardened with strict Row Level Security (RLS), explicit role grants, and query indexes.

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1. Public student leaderboard profiles (safe public fields only; no email or PII)
create table if not exists public.student_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (char_length(trim(display_name)) between 1 and 40),
  township text not null default 'Other Malaysia' check (char_length(trim(township)) between 1 and 60),
  school_name text not null default '' check (char_length(school_name) <= 80),
  xp integer not null default 0 check (xp >= 0),
  streak integer not null default 0 check (streak >= 0),
  best_streak integer not null default 0 check (best_streak >= 0),
  answered integer not null default 0 check (answered >= 0),
  correct integer not null default 0 check (correct >= 0 and correct <= answered),
  mock_exams integer not null default 0 check (mock_exams >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_student_profiles_xp_desc
  on public.student_profiles (xp desc, best_streak desc);

create index if not exists idx_student_profiles_township_xp
  on public.student_profiles (township, xp desc);

drop trigger if exists trg_student_profiles_updated_at on public.student_profiles;
create trigger trg_student_profiles_updated_at
  before update on public.student_profiles
  for each row execute function public.set_updated_at();

alter table public.student_profiles enable row level security;

revoke all on public.student_profiles from public, anon, authenticated;
grant select on public.student_profiles to anon, authenticated;
grant insert, update, delete on public.student_profiles to authenticated;

drop policy if exists "Public leaderboard read" on public.student_profiles;
create policy "Public leaderboard read"
  on public.student_profiles
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Students insert own profile" on public.student_profiles;
create policy "Students insert own profile"
  on public.student_profiles
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Students update own profile" on public.student_profiles;
create policy "Students update own profile"
  on public.student_profiles
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Students delete own profile" on public.student_profiles;
create policy "Students delete own profile"
  on public.student_profiles
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- 2. Private per-user full progress sync (mistakes, chapter mastery, exam history)
create table if not exists public.student_progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  xp integer not null default 0 check (xp >= 0),
  streak integer not null default 0 check (streak >= 0),
  best_streak integer not null default 0 check (best_streak >= 0),
  answered integer not null default 0 check (answered >= 0),
  correct integer not null default 0 check (correct >= 0 and correct <= answered),
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_student_progress_updated_at on public.student_progress;
create trigger trg_student_progress_updated_at
  before update on public.student_progress
  for each row execute function public.set_updated_at();

alter table public.student_progress enable row level security;

revoke all on public.student_progress from public, anon, authenticated;
grant select, insert, update, delete on public.student_progress to authenticated;

drop policy if exists "Students read own progress" on public.student_progress;
create policy "Students read own progress"
  on public.student_progress
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Students insert own progress" on public.student_progress;
create policy "Students insert own progress"
  on public.student_progress
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Students update own progress" on public.student_progress;
create policy "Students update own progress"
  on public.student_progress
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Students delete own progress" on public.student_progress;
create policy "Students delete own progress"
  on public.student_progress
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);
