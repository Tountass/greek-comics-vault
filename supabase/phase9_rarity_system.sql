-- =============================================================================
-- Greek Comics Vault — Phase 9: Rarity Management System & Crowdsourcing
-- Safe & idempotent (no DROP/DELETE)
-- =============================================================================

-- 1. Add rarity_confidence and rarity_note to public.issues
alter table public.issues
  add column if not exists rarity_confidence text not null default 'low'
    check (rarity_confidence in ('low', 'medium', 'high', 'verified'));

alter table public.issues
  add column if not exists rarity_note text null
    check (rarity_note is null or char_length(rarity_note) <= 400);

-- Ensure rarity_weight is bounded 1..5
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'issues_rarity_weight_1_5_check'
      and conrelid = 'public.issues'::regclass
  ) then
    alter table public.issues
      add constraint issues_rarity_weight_1_5_check
      check (rarity_weight >= 1 and rarity_weight <= 5);
  end if;
end;
$$;

create index if not exists idx_issues_rarity_confidence
  on public.issues (rarity_confidence);

-- Note: public.issues already enforces admin-only UPDATE via policy
-- `issues_update_admin_only`, so only admins can modify rarity_weight,
-- rarity_confidence, and rarity_note.

-- 2. Trigger: when admin updates issues.rarity_weight, refresh points for collectors holding that issue
create or replace function private.handle_issue_rarity_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
begin
  if new.rarity_weight is distinct from old.rarity_weight then
    for r in
      select distinct uc.user_id
      from public.user_collections uc
      where uc.issue_id = new.id
        and uc.verification_status = 'verified'
    loop
      perform private.refresh_user_stats_and_badges(r.user_id);
    end loop;
  end if;
  return new;
end;
$$;

do $$
begin
  if not exists (
    select 1 from pg_trigger
    where tgname = 'trg_issues_rarity_change'
      and tgrelid = 'public.issues'::regclass
  ) then
    create trigger trg_issues_rarity_change
      after update of rarity_weight on public.issues
      for each row
      execute function private.handle_issue_rarity_change();
  end if;
end;
$$;

-- 3. Crowdsourced Rarity Suggestions table (moderated in /admin)
create table if not exists public.rarity_suggestions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  issue_id uuid not null references public.issues(id) on delete cascade,
  proposed_rarity_weight integer not null check (proposed_rarity_weight >= 1 and proposed_rarity_weight <= 5),
  reason text not null check (char_length(trim(reason)) >= 5 and char_length(reason) <= 500),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  review_note text null check (review_note is null or char_length(review_note) <= 300),
  reviewed_by uuid null references public.profiles(id) on delete set null,
  reviewed_at timestamptz null,
  created_at timestamptz not null default now()
);

create index if not exists idx_rarity_suggestions_status_created
  on public.rarity_suggestions (status, created_at desc);

create index if not exists idx_rarity_suggestions_user
  on public.rarity_suggestions (user_id, created_at desc);

create index if not exists idx_rarity_suggestions_issue
  on public.rarity_suggestions (issue_id);

alter table public.rarity_suggestions enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'rarity_suggestions'
      and policyname = 'rarity_suggestions_select_own_or_admin'
  ) then
    create policy rarity_suggestions_select_own_or_admin
      on public.rarity_suggestions
      for select
      to authenticated
      using (
        user_id = (select auth.uid())
        or exists (
          select 1 from public.profiles p
          where p.id = (select auth.uid()) and p.role = 'admin'
        )
      );
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'rarity_suggestions'
      and policyname = 'rarity_suggestions_insert_own'
  ) then
    create policy rarity_suggestions_insert_own
      on public.rarity_suggestions
      for insert
      to authenticated
      with check (
        user_id = (select auth.uid())
        and status = 'pending'
      );
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'rarity_suggestions'
      and policyname = 'rarity_suggestions_update_admin_only'
  ) then
    create policy rarity_suggestions_update_admin_only
      on public.rarity_suggestions
      for update
      to authenticated
      using (
        exists (
          select 1 from public.profiles p
          where p.id = (select auth.uid()) and p.role = 'admin'
        )
      )
      with check (
        exists (
          select 1 from public.profiles p
          where p.id = (select auth.uid()) and p.role = 'admin'
        )
      );
  end if;
end;
$$;
