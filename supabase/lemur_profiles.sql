-- ============================================================================
-- HYPERTROPHY OS — Multi-Friend Lemurmin Profiles (Privacy-First)
-- Run this once in your Supabase project's SQL Editor.
-- Stores ONLY LemurminLiveSnapshot (~150 bytes per friend).
-- NEVER stores body weight, calories, macros, TDEE, or workout/food logs.
-- ============================================================================

create table if not exists public.lemur_profiles (
  friend_code text primary key,
  snapshot jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.lemur_profiles enable row level security;

-- Explicit grants required on newer Supabase projects for anon/publishable keys
grant select, insert, update on public.lemur_profiles to anon, authenticated;

drop policy if exists "lemur_profiles_select" on public.lemur_profiles;
create policy "lemur_profiles_select"
  on public.lemur_profiles
  for select
  using (true);

drop policy if exists "lemur_profiles_insert" on public.lemur_profiles;
create policy "lemur_profiles_insert"
  on public.lemur_profiles
  for insert
  with check (true);

drop policy if exists "lemur_profiles_update" on public.lemur_profiles;
create policy "lemur_profiles_update"
  on public.lemur_profiles
  for update
  using (true)
  with check (true);
