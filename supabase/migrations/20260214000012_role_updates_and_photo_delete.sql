-- Allow owners/admins to update member roles

-- Album members: owners can update roles
create policy "Owners update album member roles"
  on public.album_members for update using (
    album_id in (select get_my_album_ids_with_role(array['owner']))
  );

-- Calendar members: owners can update roles
create policy "Owners update calendar member roles"
  on public.calendar_members for update using (
    calendar_id in (select get_my_calendar_ids_with_role(array['owner']))
  );

-- Chat members: chat creator (admin) can update roles
-- The existing update policy only allows users to update their own last_read_at.
-- We need to also allow chat admins to update any member's role.
drop policy if exists "Members update last_read_at" on public.chat_members;
create policy "Members update own or admins update roles"
  on public.chat_members for update using (
    user_id = auth.uid()
    or chat_id in (select id from public.chats where created_by = auth.uid())
  );

-- Allow photo uploaders to delete their own photos
drop policy if exists "Owners/editors delete photos" on public.album_photos;
create policy "Owners/editors or uploader delete photos"
  on public.album_photos for delete using (
    album_id in (select get_my_album_ids_with_role(array['owner', 'editor']))
    or uploaded_by = auth.uid()
  );
