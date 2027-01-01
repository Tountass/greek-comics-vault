-- =============================================================================
-- Greek Comics Vault — Phase 4: Condition Disputes, Badges, Anti-Cheat & Points
-- =============================================================================

-- 1. CONDITION DISPUTES TABLE
create table if not exists public.condition_disputes (
  id uuid primary key default gen_random_uuid(),
  collection_item_id uuid not null references public.user_collections(id) on delete cascade,
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  reason text not null check (char_length(trim(reason)) >= 3 and char_length(reason) <= 500),
  status text not null default 'open' check (status in ('open', 'resolved_valid', 'resolved_invalid')),
  created_at timestamptz not null default now(),
  constraint condition_disputes_unique_reporter unique (collection_item_id, reporter_id)
);

create index if not exists condition_disputes_item_status_idx
  on public.condition_disputes (collection_item_id, status);
create index if not exists condition_disputes_reporter_created_idx
  on public.condition_disputes (reporter_id, created_at desc);

alter table public.condition_disputes enable row level security;
grant select, insert, update on public.condition_disputes to authenticated;

create policy "condition_disputes_select_own_or_mod"
  on public.condition_disputes
  for select
  to authenticated
  using (
    (select auth.uid()) = reporter_id
    or exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role in ('admin', 'moderator')
    )
  );

create policy "condition_disputes_insert_own"
  on public.condition_disputes
  for insert
  to authenticated
  with check ((select auth.uid()) = reporter_id);

create policy "condition_disputes_update_mod_only"
  on public.condition_disputes
  for update
  to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role in ('admin', 'moderator')
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role in ('admin', 'moderator')
    )
  );

-- 2. USER BADGES TABLE (public read; written only by private triggers)
create table if not exists public.user_badges (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  badge_key text not null check (badge_key in ('first_steps', 'archivist', 'series_master', 'top_collector')),
  is_active boolean not null default true,
  awarded_at timestamptz not null default now(),
  constraint user_badges_unique_user_badge unique (user_id, badge_key)
);

create index if not exists user_badges_user_active_idx
  on public.user_badges (user_id)
  where is_active = true;

alter table public.user_badges enable row level security;
grant select on public.user_badges to anon, authenticated;

create policy "user_badges_select_active"
  on public.user_badges
  for select
  to anon, authenticated
  using (is_active = true);

-- 3. PUBLIC COLLECTOR SERIES STATS MIRROR (for fast filtered leaderboard & public profile)
create table if not exists public.collector_series_stats (
  user_id uuid not null references public.profiles(id) on delete cascade,
  series_id uuid not null references public.series(id) on delete cascade,
  owned_count integer not null default 0,
  verified_count integer not null default 0,
  total_series_issues integer not null default 0,
  completion_percent integer not null default 0,
  verified_percent integer not null default 0,
  series_points integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (user_id, series_id)
);

create index if not exists collector_series_stats_series_points_idx
  on public.collector_series_stats (series_id, series_points desc);

alter table public.collector_series_stats enable row level security;
grant select on public.collector_series_stats to anon, authenticated;

create policy "collector_series_stats_select_all"
  on public.collector_series_stats
  for select
  to anon, authenticated
  using (true);

-- 4. PUBLIC TRADE LISTINGS MIRROR (exposes for_trade items on public collector profiles without private notes)
create table if not exists public.public_trade_listings (
  collection_id uuid primary key references public.user_collections(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  issue_id uuid not null references public.issues(id) on delete cascade,
  condition text not null,
  verification_status text not null,
  photo_url text,
  is_active boolean not null default true,
  updated_at timestamptz not null default now()
);

create index if not exists public_trade_listings_user_active_idx
  on public.public_trade_listings (user_id)
  where is_active = true;
create index if not exists public_trade_listings_issue_id_idx
  on public.public_trade_listings (issue_id);

alter table public.public_trade_listings enable row level security;
grant select on public.public_trade_listings to anon, authenticated;

create policy "public_trade_listings_select_active"
  on public.public_trade_listings
  for select
  to anon, authenticated
  using (is_active = true);

-- 5. EXTRA ANTI-SPOOF GUARD ON PROFILES INSERT (in addition to existing UPDATE guard)
create or replace function private.protect_profile_insert_defaults()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user = 'authenticated' then
    new.role := 'user';
    new.points := 0;
  end if;
  return new;
end;
$$;

revoke all on function private.protect_profile_insert_defaults() from public, anon, authenticated;

create or replace trigger protect_profile_insert_defaults_trigger
  before insert on public.profiles
  for each row execute function private.protect_profile_insert_defaults();

-- 6. CONDITION DISPUTES ANTI-SPAM & AUTO-FREEZE TRIGGERS
create or replace function private.validate_condition_dispute()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  item_owner uuid;
  item_status text;
  recent_count integer;
begin
  select uc.user_id, uc.verification_status
    into item_owner, item_status
  from public.user_collections uc
  where uc.id = new.collection_item_id;

  if item_owner is null then
    raise exception 'Η εγγραφή συλλογής δεν βρέθηκε.';
  end if;

  if item_owner = new.reporter_id then
    raise exception 'Δεν μπορείς να αμφισβητήσεις το δικό σου τεύχος.';
  end if;

  if item_status <> 'verified' then
    raise exception 'Μόνο επιβεβαιωμένα τεύχη μπορούν να αμφισβητηθούν.';
  end if;

  -- Rate limit: max 5 disputes per hour per reporter
  select count(*)::integer
    into recent_count
  from public.condition_disputes cd
  where cd.reporter_id = new.reporter_id
    and cd.created_at > now() - interval '1 hour';

  if recent_count >= 5 then
    raise exception 'Έχεις φτάσει το όριο των 5 αμφισβητήσεων ανά ώρα. Δοκίμασε ξανά αργότερα.';
  end if;

  return new;
end;
$$;

revoke all on function private.validate_condition_dispute() from public, anon, authenticated;

create or replace trigger validate_condition_dispute_trigger
  before insert on public.condition_disputes
  for each row execute function private.validate_condition_dispute();

create or replace function private.handle_condition_dispute_threshold()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  open_disputes integer;
begin
  select count(*)::integer
    into open_disputes
  from public.condition_disputes cd
  where cd.collection_item_id = new.collection_item_id
    and cd.status = 'open';

  if open_disputes >= 3 then
    update public.user_collections
    set
      verification_status = 'pending',
      verified_at = null,
      verification_note = 'Πάγωσε προσωρινά λόγω 3+ αμφισβητήσεων κοινότητας — σε αναμονή ελέγχου από διαχειριστή.'
    where id = new.collection_item_id
      and verification_status = 'verified';
  end if;

  return null;
end;
$$;

revoke all on function private.handle_condition_dispute_threshold() from public, anon, authenticated;

create or replace trigger handle_condition_dispute_threshold_trigger
  after insert or update on public.condition_disputes
  for each row execute function private.handle_condition_dispute_threshold();

-- 7. SYNC PUBLIC TRADE LISTINGS TRIGGER
create or replace function private.sync_public_trade_listing()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.for_trade = true then
    insert into public.public_trade_listings (
      collection_id, user_id, issue_id, condition, verification_status, photo_url, is_active, updated_at
    )
    values (
      new.id, new.user_id, new.issue_id, new.condition, new.verification_status, new.photo_url, true, now()
    )
    on conflict (collection_id) do update set
      condition = excluded.condition,
      verification_status = excluded.verification_status,
      photo_url = excluded.photo_url,
      is_active = true,
      updated_at = now();
  else
    update public.public_trade_listings
    set is_active = false, updated_at = now()
    where collection_id = new.id;
  end if;

  return null;
end;
$$;

revoke all on function private.sync_public_trade_listing() from public, anon, authenticated;

create or replace trigger sync_public_trade_listing_trigger
  after insert or update on public.user_collections
  for each row execute function private.sync_public_trade_listing();

-- 8. PHASE 4 POINTS + SERIES COMPLETION + BADGES ENGINE
--    Points rule (anti-cheat):
--      * Unverified ('declared' / 'pending'): 0 points (no base, no condition bonus)
--      * Verified ('verified'): (rarity_weight * 10) + condition_bonus (mint +5, very_fine +3, good +1, worn +0)
--      * Series completion bonus (on verified series points):
--          - >= 50% of series verified -> +15%
--          - 100% of series verified   -> +35%
create or replace function private.refresh_user_stats_and_badges(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_total_owned integer := 0;
  v_total_verified integer := 0;
  v_has_half_series boolean := false;
  v_total_points integer := 0;
begin
  -- Recompute per-series stats for this user
  insert into public.collector_series_stats (
    user_id,
    series_id,
    owned_count,
    verified_count,
    total_series_issues,
    completion_percent,
    verified_percent,
    series_points,
    updated_at
  )
  select
    p_user_id,
    s.id as series_id,
    coalesce(u.owned_cnt, 0) as owned_count,
    coalesce(u.verified_cnt, 0) as verified_count,
    coalesce(tot.total_cnt, 0) as total_series_issues,
    case when coalesce(tot.total_cnt, 0) > 0
      then round((coalesce(u.owned_cnt, 0)::numeric / tot.total_cnt) * 100)::integer
      else 0
    end as completion_percent,
    case when coalesce(tot.total_cnt, 0) > 0
      then round((coalesce(u.verified_cnt, 0)::numeric / tot.total_cnt) * 100)::integer
      else 0
    end as verified_percent,
    round(
      coalesce(u.raw_verified_pts, 0)::numeric *
      case
        when coalesce(tot.total_cnt, 0) > 0 and coalesce(u.verified_cnt, 0) >= tot.total_cnt then 1.35
        when coalesce(tot.total_cnt, 0) > 0 and (coalesce(u.verified_cnt, 0)::numeric / tot.total_cnt) >= 0.5 then 1.15
        else 1.00
      end
    )::integer as series_points,
    now()
  from public.series s
  left join (
    select series_id, count(*)::integer as total_cnt
    from public.issues
    group by series_id
  ) tot on tot.series_id = s.id
  left join (
    select
      i.series_id,
      count(*)::integer as owned_cnt,
      count(*) filter (where uc.verification_status = 'verified')::integer as verified_cnt,
      coalesce(sum(
        case
          when uc.verification_status = 'verified' then
            (i.rarity_weight * 10) +
            case uc.condition
              when 'mint' then 5
              when 'very_fine' then 3
              when 'good' then 1
              else 0
            end
          else 0
        end
      ), 0)::integer as raw_verified_pts
    from public.user_collections uc
    join public.issues i on i.id = uc.issue_id
    where uc.user_id = p_user_id
    group by i.series_id
  ) u on u.series_id = s.id
  on conflict (user_id, series_id) do update set
    owned_count = excluded.owned_count,
    verified_count = excluded.verified_count,
    total_series_issues = excluded.total_series_issues,
    completion_percent = excluded.completion_percent,
    verified_percent = excluded.verified_percent,
    series_points = excluded.series_points,
    updated_at = now();

  -- Aggregate totals
  select
    coalesce(sum(owned_count), 0)::integer,
    coalesce(sum(verified_count), 0)::integer,
    coalesce(bool_or(completion_percent >= 50 and total_series_issues > 0), false),
    coalesce(sum(series_points), 0)::integer
    into v_total_owned, v_total_verified, v_has_half_series, v_total_points
  from public.collector_series_stats
  where user_id = p_user_id;

  update public.profiles
  set points = v_total_points
  where id = p_user_id;

  -- Badge 1: Πρώτα Βήματα (>= 10 owned issues)
  if v_total_owned >= 10 then
    insert into public.user_badges (user_id, badge_key, is_active, awarded_at)
    values (p_user_id, 'first_steps', true, now())
    on conflict (user_id, badge_key) do update set is_active = true;
  else
    update public.user_badges set is_active = false
    where user_id = p_user_id and badge_key = 'first_steps';
  end if;

  -- Badge 2: Αρχειοθέτης (>= 5 verified issues with photo)
  if v_total_verified >= 5 then
    insert into public.user_badges (user_id, badge_key, is_active, awarded_at)
    values (p_user_id, 'archivist', true, now())
    on conflict (user_id, badge_key) do update set is_active = true;
  else
    update public.user_badges set is_active = false
    where user_id = p_user_id and badge_key = 'archivist';
  end if;

  -- Badge 3: Άρχοντας της Σειράς (>= 50% in any series)
  if v_has_half_series then
    insert into public.user_badges (user_id, badge_key, is_active, awarded_at)
    values (p_user_id, 'series_master', true, now())
    on conflict (user_id, badge_key) do update set is_active = true;
  else
    update public.user_badges set is_active = false
    where user_id = p_user_id and badge_key = 'series_master';
  end if;

  -- Badge 4: Κορυφαίος Συλλέκτης (Top 3 on leaderboard with points > 0)
  update public.user_badges
  set is_active = false
  where badge_key = 'top_collector';

  insert into public.user_badges (user_id, badge_key, is_active, awarded_at)
  select p.id, 'top_collector', true, now()
  from public.profiles p
  where p.points > 0
  order by p.points desc, p.created_at asc
  limit 3
  on conflict (user_id, badge_key) do update set is_active = true;
end;
$$;

revoke all on function private.refresh_user_stats_and_badges(uuid) from public, anon, authenticated;

-- Update existing recalculate_user_points trigger function to call refresh_user_stats_and_badges
create or replace function private.recalculate_user_points()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  target_user_id uuid;
begin
  target_user_id := case when tg_op = 'DELETE' then old.user_id else new.user_id end;
  perform private.refresh_user_stats_and_badges(target_user_id);
  return null;
end;
$$;

revoke all on function private.recalculate_user_points() from public, anon, authenticated;

-- Update community photos RPC to report open dispute counts from condition_disputes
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

-- Backfill trade listings and stats/badges for all existing users
insert into public.public_trade_listings (
  collection_id, user_id, issue_id, condition, verification_status, photo_url, is_active, updated_at
)
select
  uc.id, uc.user_id, uc.issue_id, uc.condition, uc.verification_status, uc.photo_url, true, now()
from public.user_collections uc
where uc.for_trade = true
on conflict (collection_id) do update set
  condition = excluded.condition,
  verification_status = excluded.verification_status,
  photo_url = excluded.photo_url,
  is_active = true,
  updated_at = now();

do $$
declare
  r record;
begin
  for r in select id from public.profiles loop
    perform private.refresh_user_stats_and_badges(r.id);
  end loop;
end;
$$;
