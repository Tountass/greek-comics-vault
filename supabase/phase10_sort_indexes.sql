-- =============================================================================
-- Greek Comics Vault — Phase 10: Fast Rarity & Issue Sorting Indexes
-- Safe & idempotent (no DROP/DELETE)
-- =============================================================================

create index if not exists idx_issues_rarity_sort
  on public.issues (rarity_weight desc, issue_number asc, id asc);

create index if not exists idx_issues_series_rarity_sort
  on public.issues (series_id, rarity_weight desc, issue_number asc, id asc);
