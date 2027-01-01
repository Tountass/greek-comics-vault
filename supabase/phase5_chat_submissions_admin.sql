-- =============================================================================
-- Greek Comics Vault — Phase 5: Realtime Chat, Message Reports,
-- Catalog Submissions & Admin Moderation Policies
-- =============================================================================

-- 1. Enable Supabase Realtime on public.chat_messages (idempotent)
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'chat_messages'
  ) then
    alter publication supabase_realtime add table public.chat_messages;
  end if;
end;
$$;

-- 2. Chat Rate-Limit Trigger (max 1 message every 3 seconds per user)
create or replace function private.enforce_chat_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  last_msg_at timestamptz;
begin
  select max(cm.created_at)
    into last_msg_at
  from public.chat_messages cm
  where cm.user_id = new.user_id;

  if last_msg_at is not null and last_msg_at > now() - interval '3 seconds' then
    raise exception 'Περίμενε 3 δευτερόλεπτα πριν στείλεις νέο μήνυμα.';
  end if;

  return new;
end;
$$;

revoke all on function private.enforce_chat_rate_limit() from public, anon, authenticated;

create or replace trigger enforce_chat_rate_limit_trigger
  before insert on public.chat_messages
  for each row execute function private.enforce_chat_rate_limit();

-- 3. CHAT MESSAGE REPORTS TABLE
create table if not exists public.chat_message_reports (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.chat_messages(id) on delete cascade,
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  reason text not null check (char_length(trim(reason)) >= 3 and char_length(reason) <= 300),
  status text not null default 'open' check (status in ('open', 'reviewed', 'dismissed')),
  created_at timestamptz not null default now(),
  constraint chat_message_reports_unique_reporter unique (message_id, reporter_id)
);

create index if not exists chat_message_reports_message_id_idx
  on public.chat_message_reports (message_id);
create index if not exists chat_message_reports_status_idx
  on public.chat_message_reports (status, created_at desc);

alter table public.chat_message_reports enable row level security;
grant select, insert, update on public.chat_message_reports to authenticated;

create policy "chat_message_reports_select_own_or_admin"
  on public.chat_message_reports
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

create policy "chat_message_reports_insert_own"
  on public.chat_message_reports
  for insert
  to authenticated
  with check ((select auth.uid()) = reporter_id);

create policy "chat_message_reports_update_admin"
  on public.chat_message_reports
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

create or replace function private.validate_chat_message_report()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  msg_owner uuid;
begin
  select cm.user_id into msg_owner
  from public.chat_messages cm
  where cm.id = new.message_id;

  if msg_owner is null then
    raise exception 'Το μήνυμα δεν βρέθηκε.';
  end if;

  if msg_owner = new.reporter_id then
    raise exception 'Δεν μπορείς να αναφέρεις το δικό σου μήνυμα.';
  end if;

  return new;
end;
$$;

revoke all on function private.validate_chat_message_report() from public, anon, authenticated;

create or replace trigger validate_chat_message_report_trigger
  before insert on public.chat_message_reports
  for each row execute function private.validate_chat_message_report();

-- 4. CATALOG SUBMISSIONS TABLE (Crowdsourcing with admin approval)
create table if not exists public.catalog_submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  submission_type text not null check (submission_type in ('series', 'issue')),
  series_id uuid references public.series(id) on delete set null,
  series_title text not null check (char_length(trim(series_title)) >= 2 and char_length(series_title) <= 120),
  publisher text check (publisher is null or char_length(trim(publisher)) <= 120),
  issue_number integer check (issue_number is null or issue_number > 0),
  issue_title text check (issue_title is null or char_length(trim(issue_title)) <= 160),
  release_year integer check (release_year is null or (release_year >= 1900 and release_year <= 2100)),
  edition text check (edition is null or char_length(edition) <= 120),
  notes text check (notes is null or char_length(notes) <= 1000),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  review_note text,
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists catalog_submissions_status_created_idx
  on public.catalog_submissions (status, created_at desc);
create index if not exists catalog_submissions_user_id_idx
  on public.catalog_submissions (user_id, created_at desc);

alter table public.catalog_submissions enable row level security;
grant select, insert, update on public.catalog_submissions to authenticated;

create policy "catalog_submissions_select_own_or_admin"
  on public.catalog_submissions
  for select
  to authenticated
  using (
    (select auth.uid()) = user_id
    or exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'admin'
    )
  );

create policy "catalog_submissions_insert_own_pending"
  on public.catalog_submissions
  for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and status = 'pending'
  );

create policy "catalog_submissions_update_admin_only"
  on public.catalog_submissions
  for update
  to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'admin'
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'admin'
    )
  );

-- 5. ADMIN RLS POLICIES FOR CATALOG APPROVALS & DISPUTE RESOLUTION
grant insert, update on public.series, public.issues to authenticated;

create policy "series_insert_admin_only"
  on public.series
  for insert
  to authenticated
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'admin'
    )
  );

create policy "series_update_admin_only"
  on public.series
  for update
  to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'admin'
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'admin'
    )
  );

create policy "issues_insert_admin_only"
  on public.issues
  for insert
  to authenticated
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'admin'
    )
  );

create policy "issues_update_admin_only"
  on public.issues
  for update
  to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'admin'
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'admin'
    )
  );

-- Allow admins to inspect and update verification_status on disputed user_collections
create policy "user_collections_select_admin"
  on public.user_collections
  for select
  to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'admin'
    )
  );

create policy "user_collections_update_admin"
  on public.user_collections
  for update
  to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'admin'
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'admin'
    )
  );

-- Update verification trigger so admins resolving disputes can set 'verified' / 'declared'
create or replace function private.enforce_collection_verification_rules()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  issue_rarity integer;
  caller_is_admin boolean := false;
begin
  select i.rarity_weight
    into issue_rarity
  from public.issues i
  where i.id = new.issue_id;

  issue_rarity := coalesce(issue_rarity, 1);

  if new.photo_url is null then
    new.verification_status := 'declared';
    new.photo_hash := null;
    new.verified_at := null;
    return new;
  end if;

  if auth.uid() is not null then
    select exists (
      select 1 from public.profiles p
      where p.id = auth.uid()
        and p.role = 'admin'
    ) into caller_is_admin;
  end if;

  if caller_is_admin then
    if new.verification_status = 'verified' and new.verified_at is null then
      new.verified_at := now();
    elsif new.verification_status <> 'verified' then
      new.verified_at := null;
    end if;
    return new;
  end if;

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
      if tg_op = 'INSERT'
        or old.verification_status is distinct from 'verified'
        or old.photo_hash is distinct from new.photo_hash
      then
        new.verification_status := 'pending';
        new.verified_at := null;
      end if;
    end if;
  else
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
