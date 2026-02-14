-- Add is_public flag to albums and document_folders
-- Public albums/folders are visible to all authenticated users

-- ============================================================
-- Albums
-- ============================================================

alter table public.albums add column is_public boolean not null default false;

-- Drop existing SELECT policy and replace with one that includes public albums
drop policy if exists "Users see own albums" on public.albums;
create policy "Users see own or public albums"
  on public.albums for select using (
    is_public = true
    or id in (select album_id from public.album_members where user_id = auth.uid())
  );

-- Allow any authenticated user to see photos in public albums
drop policy if exists "Members see album photos" on public.album_photos;
create policy "Members or public see album photos"
  on public.album_photos for select using (
    album_id in (
      select album_id from public.album_members where user_id = auth.uid()
    )
    or album_id in (
      select id from public.albums where is_public = true
    )
  );

-- Allow any authenticated user to see members of public albums
drop policy if exists "Members see album members" on public.album_members;
create policy "Members or public see album members"
  on public.album_members for select using (
    album_id in (
      select album_id from public.album_members where user_id = auth.uid()
    )
    or album_id in (
      select id from public.albums where is_public = true
    )
  );

-- ============================================================
-- Document Folders
-- ============================================================

alter table public.document_folders add column is_public boolean not null default false;

-- Drop existing SELECT policy and replace with one that includes public folders
drop policy if exists "Users see own folders" on public.document_folders;
create policy "Users see own or public folders"
  on public.document_folders for select using (
    created_by = auth.uid()
    or id in (select get_my_shared_folder_ids())
    or is_public = true
  );

-- Allow any authenticated user to see documents in public folders
drop policy if exists "Users see own documents" on public.documents;
create policy "Users see own or public documents"
  on public.documents for select using (
    uploaded_by = auth.uid()
    or id in (select get_my_shared_document_ids())
    or folder_id in (
      select id from public.document_folders where is_public = true
    )
  );
