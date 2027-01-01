-- =============================================================================
-- Greek Comics Vault — Phase 7: Server-Side Pagination Indexes & Years RPC
-- Safe & idempotent (no DROP/DELETE)
-- =============================================================================

-- Composite index for fast filtered & sorted pagination on /catalog, /series/[slug], /checklist
create index if not exists idx_issues_series_year_number
  on public.issues (series_id, release_year, issue_number);

-- Fast distinct release years RPC (avoids fetching thousands of rows just for a year dropdown)
create or replace function public.get_distinct_issue_years(p_series_id uuid default null)
returns table (release_year integer)
language sql
stable
security invoker
set search_path = ''
as $$
  select distinct i.release_year
  from public.issues i
  where p_series_id is null or i.series_id = p_series_id
  order by i.release_year asc;
$$;

grant execute on function public.get_distinct_issue_years(uuid) to anon, authenticated;
