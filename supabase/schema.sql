-- =============================================================================
-- Greek Comics Vault — Phase 2 Database Schema & Row Level Security (RLS)
-- =============================================================================

-- Private schema for internal trigger functions (not exposed via PostgREST)
create schema if not exists private;

-- -----------------------------------------------------------------------------
-- 1. PROFILES (1-to-1 with auth.users)
-- -----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique,
  avatar_url text,
  role text not null default 'user' check (role in ('user', 'moderator', 'admin')),
  points integer not null default 0 check (points >= 0),
  created_at timestamptz not null default now()
);

create index if not exists profiles_points_idx on public.profiles (points desc);

-- Auto-create profile when a user registers in auth.users
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  base_username text;
  candidate_username text;
begin
  base_username := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'username'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'collector'
  );

  candidate_username := base_username;

  -- Ensure uniqueness if the desired username is already taken
  if exists (select 1 from public.profiles where username = candidate_username) then
    candidate_username := base_username || '_' || substr(replace(new.id::text, '-', ''), 1, 6);
  end if;

  insert into public.profiles (id, username, avatar_url)
  values (
    new.id,
    candidate_username,
    nullif(trim(new.raw_user_meta_data ->> 'avatar_url'), '')
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

revoke all on function private.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- Prevent authenticated users from modifying their own role or points
create or replace function private.protect_profile_privileged_fields()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user = 'authenticated' then
    new.role := old.role;
    new.points := old.points;
  end if;
  return new;
end;
$$;

revoke all on function private.protect_profile_privileged_fields() from public, anon, authenticated;

drop trigger if exists protect_profile_privileged_fields_trigger on public.profiles;
create trigger protect_profile_privileged_fields_trigger
  before update on public.profiles
  for each row execute function private.protect_profile_privileged_fields();

-- -----------------------------------------------------------------------------
-- 2. SERIES
-- -----------------------------------------------------------------------------
create table if not exists public.series (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  publisher text not null,
  description text not null default '',
  start_year integer not null check (start_year >= 1900 and start_year <= 2100),
  end_year integer check (end_year is null or end_year >= start_year),
  cover_url text,
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 3. ISSUES
-- -----------------------------------------------------------------------------
create table if not exists public.issues (
  id uuid primary key default gen_random_uuid(),
  series_id uuid not null references public.series(id) on delete cascade,
  issue_number integer not null check (issue_number > 0),
  title text not null,
  release_year integer not null check (release_year >= 1900 and release_year <= 2100),
  edition text,
  rarity_weight integer not null default 1 check (rarity_weight >= 1 and rarity_weight <= 10),
  cover_url text,
  created_at timestamptz not null default now(),
  constraint issues_series_issue_number_unique unique (series_id, issue_number)
);

create index if not exists issues_series_id_idx on public.issues (series_id);
create index if not exists issues_release_year_idx on public.issues (release_year);
create index if not exists issues_created_at_idx on public.issues (created_at desc);

-- -----------------------------------------------------------------------------
-- 4. USER COLLECTIONS
-- -----------------------------------------------------------------------------
create table if not exists public.user_collections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  issue_id uuid not null references public.issues(id) on delete cascade,
  condition text not null default 'very_fine' check (condition in ('mint', 'very_fine', 'good', 'worn')),
  verification_status text not null default 'declared' check (verification_status in ('declared', 'pending', 'verified')),
  photo_url text,
  notes text,
  for_trade boolean not null default false,
  created_at timestamptz not null default now(),
  constraint user_collections_user_issue_unique unique (user_id, issue_id)
);

create index if not exists user_collections_user_id_idx on public.user_collections (user_id);
create index if not exists user_collections_issue_id_idx on public.user_collections (issue_id);

-- -----------------------------------------------------------------------------
-- 5. WISHLISTS
-- -----------------------------------------------------------------------------
create table if not exists public.wishlists (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  issue_id uuid not null references public.issues(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint wishlists_user_issue_unique unique (user_id, issue_id)
);

create index if not exists wishlists_user_id_idx on public.wishlists (user_id);
create index if not exists wishlists_issue_id_idx on public.wishlists (issue_id);

-- -----------------------------------------------------------------------------
-- 6. CHAT CHANNELS
-- -----------------------------------------------------------------------------
create table if not exists public.chat_channels (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  description text not null default '',
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 7. CHAT MESSAGES
-- -----------------------------------------------------------------------------
create table if not exists public.chat_messages (
  id uuid primary key default gen_random_uuid(),
  channel_id uuid not null references public.chat_channels(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  content text not null check (char_length(trim(content)) > 0 and char_length(content) <= 2000),
  created_at timestamptz not null default now()
);

create index if not exists chat_messages_channel_created_idx on public.chat_messages (channel_id, created_at desc);
create index if not exists chat_messages_user_id_idx on public.chat_messages (user_id);

-- =============================================================================
-- ROW LEVEL SECURITY (RLS) & DATA API GRANTS
-- =============================================================================

alter table public.profiles enable row level security;
alter table public.series enable row level security;
alter table public.issues enable row level security;
alter table public.user_collections enable row level security;
alter table public.wishlists enable row level security;
alter table public.chat_channels enable row level security;
alter table public.chat_messages enable row level security;

-- Explicit table privileges for PostgREST Data API
grant usage on schema public to anon, authenticated;

grant select on public.series, public.issues, public.chat_channels, public.profiles, public.chat_messages to anon, authenticated;
grant insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.user_collections, public.wishlists to authenticated;
grant insert, delete on public.chat_messages to authenticated;

-- ---- series: public read ----
drop policy if exists "series_select_all" on public.series;
create policy "series_select_all"
  on public.series
  for select
  to anon, authenticated
  using (true);

-- ---- issues: public read ----
drop policy if exists "issues_select_all" on public.issues;
create policy "issues_select_all"
  on public.issues
  for select
  to anon, authenticated
  using (true);

-- ---- chat_channels: public read ----
drop policy if exists "chat_channels_select_all" on public.chat_channels;
create policy "chat_channels_select_all"
  on public.chat_channels
  for select
  to anon, authenticated
  using (true);

-- ---- profiles: public read, self insert/update ----
drop policy if exists "profiles_select_all" on public.profiles;
create policy "profiles_select_all"
  on public.profiles
  for select
  to anon, authenticated
  using (true);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles
  for insert
  to authenticated
  with check ((select auth.uid()) = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles
  for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- ---- user_collections: own records only ----
drop policy if exists "user_collections_select_own" on public.user_collections;
create policy "user_collections_select_own"
  on public.user_collections
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "user_collections_insert_own" on public.user_collections;
create policy "user_collections_insert_own"
  on public.user_collections
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "user_collections_update_own" on public.user_collections;
create policy "user_collections_update_own"
  on public.user_collections
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "user_collections_delete_own" on public.user_collections;
create policy "user_collections_delete_own"
  on public.user_collections
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ---- wishlists: own records only ----
drop policy if exists "wishlists_select_own" on public.wishlists;
create policy "wishlists_select_own"
  on public.wishlists
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "wishlists_insert_own" on public.wishlists;
create policy "wishlists_insert_own"
  on public.wishlists
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "wishlists_update_own" on public.wishlists;
create policy "wishlists_update_own"
  on public.wishlists
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "wishlists_delete_own" on public.wishlists;
create policy "wishlists_delete_own"
  on public.wishlists
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ---- chat_messages: public read, authenticated insert/delete own ----
drop policy if exists "chat_messages_select_all" on public.chat_messages;
create policy "chat_messages_select_all"
  on public.chat_messages
  for select
  to anon, authenticated
  using (true);

drop policy if exists "chat_messages_insert_own" on public.chat_messages;
create policy "chat_messages_insert_own"
  on public.chat_messages
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "chat_messages_delete_own" on public.chat_messages;
create policy "chat_messages_delete_own"
  on public.chat_messages
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);
