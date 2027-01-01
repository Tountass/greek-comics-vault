-- =============================================================================
-- Greek Comics Vault — Hybrid Verification, Anti-Duplicate Hash,
-- Community Reports & Automatic Points Trigger
-- =============================================================================

-- 1. Extend user_collections with verification metadata & duplicate-image hash
alter table public.user_collections
  add column if not exists photo_hash text,
  add column if not exists verification_code text,
  add column if not exists verification_note text,
  add column if not exists verified_at timestamptz;

-- Prevent the exact same image from being uploaded across multiple entries/users
create unique index if not exists user_collections_photo_hash_unique_idx
  on public.user_collections (photo_hash)
  where photo_hash is not null;

-- 2. Community reports table for suspicious verification photos
create table if not exists public.collection_reports (
  id uuid primary key default gen_random_uuid(),
  collection_id uuid not null references public.user_collections(id) on delete cascade,
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  reason text not null check (char_length(trim(reason)) >= 3 and char_length(reason) <= 500),
  status text not null default 'open' check (status in ('open', 'reviewed', 'dismissed')),
  created_at timestamptz not null default now(),
  constraint collection_reports_unique_per_user unique (collection_id, reporter_id)
);

create index if not exists collection_reports_collection_id_idx
  on public.collection_reports (collection_id);
create index if not exists collection_reports_reporter_id_idx
  on public.collection_reports (reporter_id);

alter table public.collection_reports enable row level security;

grant select, insert on public.collection_reports to authenticated;

drop policy if exists "collection_reports_select_own" on public.collection_reports;
create policy "collection_reports_select_own"
  on public.collection_reports
  for select
  to authenticated
  using ((select auth.uid()) = reporter_id);

drop policy if exists "collection_reports_insert_own" on public.collection_reports;
create policy "collection_reports_insert_own"
  on public.collection_reports
  for insert
  to authenticated
  with check ((select auth.uid()) = reporter_id);

-- 3. Hybrid Verification Enforcement Trigger
--    - Common/Uncommon (rarity_weight <= 3): auto-verified immediately when photo + hash are present
--    - Rare/Very Rare (rarity_weight >= 4): direct client calls stay 'pending'; only trusted server (AI Vision/admin) can set 'verified'
create or replace function private.enforce_collection_verification_rules()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  issue_rarity integer;
begin
  select i.rarity_weight
    into issue_rarity
  from public.issues i
  where i.id = new.issue_id;

  issue_rarity := coalesce(issue_rarity, 1);

  -- No photo attached -> always 'declared'
  if new.photo_url is null then
    new.verification_status := 'declared';
    new.photo_hash := null;
    new.verified_at := null;
    return new;
  end if;

  -- Direct authenticated client call (subject to anti-cheat rules)
  if session_user = 'authenticator' and current_setting('request.jwt.claim.role', true) = 'authenticated' then
    if issue_rarity <= 3 then
      if new.photo_hash is not null then
        new.verification_status := 'verified';
        new.verified_at := coalesce(new.verified_at, now());
        new.verification_note := coalesce(
          nullif(trim(new.verification_note), ''),
          'Αυτόματη επιβεβαίωση (κοινό/ασυνήθιστο τεύχος με έλεγχο διπλοτύπου).'
        );
      else
        new.verification_status := 'pending';
        new.verified_at := null;
      end if;
    else
      -- Rare issues (rarity_weight >= 4): cannot self-verify directly from browser JWT
      if tg_op = 'INSERT'
        or old.verification_status is distinct from 'verified'
        or old.photo_hash is distinct from new.photo_hash
      then
        new.verification_status := 'pending';
        new.verified_at := null;
      end if;
    end if;
  else
    -- Trusted server / service_role / postgres update
    if new.verification_status = 'verified' and new.verified_at is null then
      new.verified_at := now();
    elsif new.verification_status <> 'verified' then
      new.verified_at := null;
    end if;
  end if;

  return new;
end;
$$;

revoke all on function private.enforce_collection_verification_rules() from public, anon, authenticated;

drop trigger if exists enforce_collection_verification_rules_trigger on public.user_collections;
create trigger enforce_collection_verification_rules_trigger
  before insert or update on public.user_collections
  for each row execute function private.enforce_collection_verification_rules();

-- 4. Automatic Points Recalculation Trigger
--    Declared / Pending: 0 points (saved in collection, no leaderboard points)
--    Verified with photo: 20 * rarity_weight
create or replace function private.recalculate_user_points()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_user_id uuid;
  computed_points integer;
begin
  target_user_id := case when tg_op = 'DELETE' then old.user_id else new.user_id end;

  select coalesce(
    sum(
      case
        when uc.verification_status = 'verified' then i.rarity_weight * 20
        else 0
      end
    ),
    0
  )::integer
    into computed_points
  from public.user_collections uc
  join public.issues i on i.id = uc.issue_id
  where uc.user_id = target_user_id;

  update public.profiles
  set points = computed_points
  where id = target_user_id;

  return null;
end;
$$;

revoke all on function private.recalculate_user_points() from public, anon, authenticated;

drop trigger if exists recalculate_user_points_trigger on public.user_collections;
create trigger recalculate_user_points_trigger
  after insert or update or delete on public.user_collections
  for each row execute function private.recalculate_user_points();

-- 5. Safe Public Gallery Table & SECURITY INVOKER Function (never leaks private notes)
create table if not exists public.verified_issue_photos (
  collection_id uuid primary key references public.user_collections(id) on delete cascade,
  issue_id uuid not null references public.issues(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  condition text not null,
  photo_url text not null,
  for_trade boolean not null default false,
  is_active boolean not null default true,
  verified_at timestamptz not null default now()
);

create index if not exists verified_issue_photos_issue_id_idx
  on public.verified_issue_photos (issue_id, verified_at desc);
create index if not exists verified_issue_photos_user_id_idx
  on public.verified_issue_photos (user_id);

alter table public.verified_issue_photos enable row level security;
grant select on public.verified_issue_photos to anon, authenticated;

drop policy if exists "verified_issue_photos_select_active" on public.verified_issue_photos;
create policy "verified_issue_photos_select_active"
  on public.verified_issue_photos
  for select
  to anon, authenticated
  using (is_active = true);

create or replace function private.sync_verified_issue_photo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.verification_status = 'verified' and new.photo_url is not null then
    insert into public.verified_issue_photos (
      collection_id, issue_id, user_id, condition, photo_url, for_trade, is_active, verified_at
    )
    values (
      new.id, new.issue_id, new.user_id, new.condition, new.photo_url, new.for_trade, true, coalesce(new.verified_at, now())
    )
    on conflict (collection_id) do update set
      condition = excluded.condition,
      photo_url = excluded.photo_url,
      for_trade = excluded.for_trade,
      is_active = true,
      verified_at = excluded.verified_at;
  else
    update public.verified_issue_photos
    set is_active = false
    where collection_id = new.id;
  end if;

  return null;
end;
$$;

revoke all on function private.sync_verified_issue_photo() from public, anon, authenticated;

create or replace trigger sync_verified_issue_photo_trigger
  after insert or update on public.user_collections
  for each row execute function private.sync_verified_issue_photo();

create or replace function public.get_issue_community_photos(p_issue_id uuid)
returns table (
  collection_id uuid,
  user_id uuid,
  username text,
  condition text,
  photo_url text,
  verified_at timestamptz,
  for_trade boolean,
  reports_count bigint
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    vip.collection_id,
    vip.user_id,
    coalesce(p.username, 'Συλλέκτης') as username,
    vip.condition,
    vip.photo_url,
    vip.verified_at,
    vip.for_trade,
    0::bigint as reports_count
  from public.verified_issue_photos vip
  join public.profiles p on p.id = vip.user_id
  where vip.issue_id = p_issue_id
    and vip.is_active = true
  order by vip.verified_at desc;
$$;

revoke all on function public.get_issue_community_photos(uuid) from public;
grant execute on function public.get_issue_community_photos(uuid) to anon, authenticated;

-- 6. Backfill points for any existing collections
update public.profiles p
set points = coalesce((
  select sum(
    case
      when uc.verification_status = 'verified' then i.rarity_weight * 20
      else 0
    end
  )::integer
  from public.user_collections uc
  join public.issues i on i.id = uc.issue_id
  where uc.user_id = p.id
), 0);
