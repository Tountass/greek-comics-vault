-- =============================================================================
-- Greek Comics Vault — Phase 3 Storage Bucket & RLS Policies
-- =============================================================================

-- 1. Create public bucket for issue verification photos (5 MB max, image types only)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'issue-verifications',
  'issue-verifications',
  true,
  5242880,
  array['image/webp', 'image/jpeg', 'image/png']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- 2. RLS Policies on storage.objects for issue-verifications
-- Public read (everyone can view verification photos)
drop policy if exists "issue_verifications_select_public" on storage.objects;
create policy "issue_verifications_select_public"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'issue-verifications');

-- Authenticated users can upload only into their own folder: <user_id>/...
drop policy if exists "issue_verifications_insert_own_folder" on storage.objects;
create policy "issue_verifications_insert_own_folder"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'issue-verifications'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- Authenticated users can overwrite/update only files in their own folder (needed for upsert)
drop policy if exists "issue_verifications_update_own_folder" on storage.objects;
create policy "issue_verifications_update_own_folder"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'issue-verifications'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  )
  with check (
    bucket_id = 'issue-verifications'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- Authenticated users can delete only files in their own folder
drop policy if exists "issue_verifications_delete_own_folder" on storage.objects;
create policy "issue_verifications_delete_own_folder"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'issue-verifications'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
