-- =============================================================================
-- Greek Comics Vault — Phase 6: Public comic-covers Bucket & Performance RPC
-- =============================================================================

-- 1. Create public bucket for lightweight WebP catalog covers (max 512 KB, WebP only)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'comic-covers',
  'comic-covers',
  true,
  524288,
  array['image/webp']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- 2. Storage RLS Policies for comic-covers (public read, admin-only write/delete)
create policy "comic_covers_select_public"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'comic-covers');

create policy "comic_covers_insert_admin"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'comic-covers'
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'admin'
    )
  );

create policy "comic_covers_update_admin"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'comic-covers'
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'admin'
    )
  )
  with check (
    bucket_id = 'comic-covers'
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'admin'
    )
  );

create policy "comic_covers_delete_admin"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'comic-covers'
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid())
        and p.role = 'admin'
    )
  );

-- 3. Lightweight aggregated issue count per series (avoids fetching all issue rows just to count)
create or replace function public.get_series_issue_counts()
returns table (
  series_id uuid,
  issue_count bigint
)
language sql
stable
security invoker
set search_path = ''
as $$
  select i.series_id, count(*)::bigint as issue_count
  from public.issues i
  group by i.series_id;
$$;

revoke all on function public.get_series_issue_counts() from public;
grant execute on function public.get_series_issue_counts() to anon, authenticated;
