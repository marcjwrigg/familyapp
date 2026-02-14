-- Fix infinite recursion between albums <-> album_members RLS policies
-- by using SECURITY DEFINER functions that bypass RLS.

-- Helper: get album IDs the current user is a member of
create or replace function public.get_my_album_ids()
returns setof uuid
language sql
security definer
set search_path = public
stable
as $$
  select album_id from album_members where user_id = auth.uid();
$$;

-- Helper: get IDs of public albums
create or replace function public.get_public_album_ids()
returns setof uuid
language sql
security definer
set search_path = public
stable
as $$
  select id from albums where is_public = true;
$$;

-- Drop the recursive policies
drop policy if exists "Users see own or public albums" on public.albums;
drop policy if exists "Members or public see album members" on public.album_members;
drop policy if exists "Members or public see album photos" on public.album_photos;

-- Recreate using helper functions (no cross-table RLS evaluation)
create policy "Users see own or public albums"
  on public.albums for select using (
    is_public = true
    or id in (select get_my_album_ids())
  );

create policy "Members or public see album members"
  on public.album_members for select using (
    album_id in (select get_my_album_ids())
    or album_id in (select get_public_album_ids())
  );

create policy "Members or public see album photos"
  on public.album_photos for select using (
    album_id in (select get_my_album_ids())
    or album_id in (select get_public_album_ids())
  );
