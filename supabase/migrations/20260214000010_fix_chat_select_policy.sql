-- Fix: INSERT...RETURNING requires SELECT access, but the user isn't in
-- the *_members table yet at that point. Add created_by = auth.uid()
-- as an alternative SELECT condition for chats, albums, and calendars.

drop policy if exists "Users see own chats" on public.chats;
create policy "Users see own chats"
  on public.chats for select using (
    created_by = auth.uid() or
    id in (select get_my_chat_ids())
  );

drop policy if exists "Users see own albums" on public.albums;
create policy "Users see own albums"
  on public.albums for select using (
    created_by = auth.uid() or
    id in (select get_my_album_ids())
  );

drop policy if exists "Users see own calendars" on public.calendars;
create policy "Users see own calendars"
  on public.calendars for select using (
    created_by = auth.uid() or
    id in (select get_my_calendar_ids())
  );
