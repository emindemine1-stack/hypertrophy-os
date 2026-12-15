-- ============================================================================
-- HYPERTROPHY OS — Privacy-First 1v1 Buddy Sync Table
-- Stores ONLY lightweight LemurminLiveSnapshot JSON (~150 bytes per slot).
-- Never stores body weight, calories, macros, TDEE, or raw logs.
-- ============================================================================

create table if not exists public.buddy_pairs (
  pair_code text primary key,
  slot_a_snapshot jsonb,
  slot_b_snapshot jsonb,
  active_pact jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Non-breaking migration for existing deployments
alter table public.buddy_pairs add column if not exists active_pact jsonb;

create index if not exists idx_buddy_pairs_updated_at
  on public.buddy_pairs (updated_at desc);

-- Grant table privileges for anon/authenticated API roles (required on newer Supabase projects)
grant usage on schema public to anon, authenticated;
grant select, insert, update on public.buddy_pairs to anon, authenticated;

-- Enable Row Level Security (anonymous pair-code access for lightweight 1v1 sync)
alter table public.buddy_pairs enable row level security;

drop policy if exists "buddy_pairs_select_by_code" on public.buddy_pairs;
create policy "buddy_pairs_select_by_code"
  on public.buddy_pairs
  for select
  to anon, authenticated
  using (true);

drop policy if exists "buddy_pairs_insert_anon" on public.buddy_pairs;
create policy "buddy_pairs_insert_anon"
  on public.buddy_pairs
  for insert
  to anon, authenticated
  with check (char_length(pair_code) between 6 and 12);

drop policy if exists "buddy_pairs_update_anon" on public.buddy_pairs;
create policy "buddy_pairs_update_anon"
  on public.buddy_pairs
  for update
  to anon, authenticated
  using (true)
  with check (char_length(pair_code) between 6 and 12);
