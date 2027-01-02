-- =============================================================================
-- Greek Comics Vault — Phase 8: Badge >=70% Threshold & Hide Bonelli Chat Channel
-- Safe & idempotent (no DROP/DELETE)
-- =============================================================================

-- 1. Hide Bonelli chat channel cleanly via is_active flag
alter table public.chat_channels
  add column if not exists is_active boolean not null default true;

update public.chat_channels
set is_active = false
where slug = 'bonelli';

-- 2. Update series_master badge threshold from >= 50% to >= 70%
create or replace function private.refresh_user_stats_and_badges(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_total_owned integer := 0;
  v_total_verified integer := 0;
  v_has_master_series boolean := false;
  v_total_points integer := 0;
begin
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

  select
    coalesce(sum(owned_count), 0)::integer,
    coalesce(sum(verified_count), 0)::integer,
    coalesce(bool_or(completion_percent >= 70 and total_series_issues > 0), false),
    coalesce(sum(series_points), 0)::integer
    into v_total_owned, v_total_verified, v_has_master_series, v_total_points
  from public.collector_series_stats
  where user_id = p_user_id;

  update public.profiles
  set points = v_total_points
  where id = p_user_id;

  if v_total_owned >= 10 then
    insert into public.user_badges (user_id, badge_key, is_active, awarded_at)
    values (p_user_id, 'first_steps', true, now())
    on conflict (user_id, badge_key) do update set is_active = true;
  else
    update public.user_badges set is_active = false
    where user_id = p_user_id and badge_key = 'first_steps';
  end if;

  if v_total_verified >= 5 then
    insert into public.user_badges (user_id, badge_key, is_active, awarded_at)
    values (p_user_id, 'archivist', true, now())
    on conflict (user_id, badge_key) do update set is_active = true;
  else
    update public.user_badges set is_active = false
    where user_id = p_user_id and badge_key = 'archivist';
  end if;

  if v_has_master_series then
    insert into public.user_badges (user_id, badge_key, is_active, awarded_at)
    values (p_user_id, 'series_master', true, now())
    on conflict (user_id, badge_key) do update set is_active = true;
  else
    update public.user_badges set is_active = false
    where user_id = p_user_id and badge_key = 'series_master';
  end if;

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

-- Recompute existing users' stats & badges with the new 70% threshold
do $$
declare
  r record;
begin
  for r in select id from public.profiles loop
    perform private.refresh_user_stats_and_badges(r.id);
  end loop;
end;
$$;
