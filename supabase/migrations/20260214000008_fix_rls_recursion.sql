-- Fix infinite recursion in RLS policies
-- The *_members tables had self-referencing policies that caused infinite recursion.
-- Solution: security definer helper functions that bypass RLS for membership lookups.

-- ============================================================
-- Helper functions (security definer = bypasses RLS)
-- ============================================================

create or replace function public.get_my_chat_ids()
returns setof uuid
language sql
security definer
set search_path = public
stable
as $$
  select chat_id from chat_members where user_id = auth.uid();
$$;

create or replace function public.get_my_album_ids()
returns setof uuid
language sql
security definer
set search_path = public
stable
as $$
  select album_id from album_members where user_id = auth.uid();
$$;

create or replace function public.get_my_album_ids_with_role(allowed_roles text[])
returns setof uuid
language sql
security definer
set search_path = public
stable
as $$
  select album_id from album_members where user_id = auth.uid() and role = any(allowed_roles);
$$;

create or replace function public.get_my_calendar_ids()
returns setof uuid
language sql
security definer
set search_path = public
stable
as $$
  select calendar_id from calendar_members where user_id = auth.uid();
$$;

create or replace function public.get_my_calendar_ids_with_role(allowed_roles text[])
returns setof uuid
language sql
security definer
set search_path = public
stable
as $$
  select calendar_id from calendar_members where user_id = auth.uid() and role = any(allowed_roles);
$$;

-- ============================================================
-- Drop all affected policies
-- ============================================================

-- chats
drop policy if exists "Users see own chats" on public.chats;
-- chat_members
drop policy if exists "Members see chat members" on public.chat_members;
drop policy if exists "Chat creators add members" on public.chat_members;
-- messages
drop policy if exists "Members see messages" on public.messages;
drop policy if exists "Members send messages" on public.messages;
-- message_attachments
drop policy if exists "See attachments for visible messages" on public.message_attachments;
drop policy if exists "Members add attachments" on public.message_attachments;

-- albums
drop policy if exists "Users see own albums" on public.albums;
drop policy if exists "Owners/editors manage albums" on public.albums;
drop policy if exists "Owners delete albums" on public.albums;
-- album_members
drop policy if exists "Members see album members" on public.album_members;
drop policy if exists "Owners manage album members" on public.album_members;
drop policy if exists "Owners remove album members" on public.album_members;
-- album_photos
drop policy if exists "Members see album photos" on public.album_photos;
drop policy if exists "Owners/editors add photos" on public.album_photos;
drop policy if exists "Owners/editors delete photos" on public.album_photos;

-- calendars
drop policy if exists "Users see own calendars" on public.calendars;
drop policy if exists "Owners update calendars" on public.calendars;
drop policy if exists "Owners delete calendars" on public.calendars;
-- calendar_members
drop policy if exists "Members see calendar members" on public.calendar_members;
drop policy if exists "Owners manage calendar members" on public.calendar_members;
drop policy if exists "Owners remove calendar members" on public.calendar_members;
-- calendar_events
drop policy if exists "Members see events" on public.calendar_events;
drop policy if exists "Editors create events" on public.calendar_events;
drop policy if exists "Editors update events" on public.calendar_events;
drop policy if exists "Editors delete events" on public.calendar_events;

-- ============================================================
-- Recreate policies using helper functions
-- ============================================================

-- CHATS -----------------------------------------------------------

create policy "Users see own chats"
  on public.chats for select using (
    id in (select get_my_chat_ids())
  );

create policy "Members see chat members"
  on public.chat_members for select using (
    chat_id in (select get_my_chat_ids())
  );

create policy "Chat creators add members"
  on public.chat_members for insert with check (
    chat_id in (select id from public.chats where created_by = auth.uid())
    or user_id = auth.uid()
  );

create policy "Members see messages"
  on public.messages for select using (
    chat_id in (select get_my_chat_ids())
  );

create policy "Members send messages"
  on public.messages for insert with check (
    sender_id = auth.uid() and
    chat_id in (select get_my_chat_ids())
  );

create policy "See attachments for visible messages"
  on public.message_attachments for select using (
    message_id in (select id from public.messages where chat_id in (select get_my_chat_ids()))
  );

create policy "Members add attachments"
  on public.message_attachments for insert with check (
    message_id in (select id from public.messages where sender_id = auth.uid())
  );

-- ALBUMS ----------------------------------------------------------

create policy "Users see own albums"
  on public.albums for select using (
    id in (select get_my_album_ids())
  );

create policy "Owners/editors manage albums"
  on public.albums for update using (
    id in (select get_my_album_ids_with_role(array['owner', 'editor']))
  );

create policy "Owners delete albums"
  on public.albums for delete using (
    id in (select get_my_album_ids_with_role(array['owner']))
  );

create policy "Members see album members"
  on public.album_members for select using (
    album_id in (select get_my_album_ids())
  );

create policy "Owners manage album members"
  on public.album_members for insert with check (
    album_id in (select get_my_album_ids_with_role(array['owner']))
    or user_id = auth.uid()
  );

create policy "Owners remove album members"
  on public.album_members for delete using (
    album_id in (select get_my_album_ids_with_role(array['owner']))
  );

create policy "Members see album photos"
  on public.album_photos for select using (
    album_id in (select get_my_album_ids())
  );

create policy "Owners/editors add photos"
  on public.album_photos for insert with check (
    album_id in (select get_my_album_ids_with_role(array['owner', 'editor']))
  );

create policy "Owners/editors delete photos"
  on public.album_photos for delete using (
    album_id in (select get_my_album_ids_with_role(array['owner', 'editor']))
  );

-- CALENDARS -------------------------------------------------------

create policy "Users see own calendars"
  on public.calendars for select using (
    id in (select get_my_calendar_ids())
  );

create policy "Owners update calendars"
  on public.calendars for update using (
    id in (select get_my_calendar_ids_with_role(array['owner']))
  );

create policy "Owners delete calendars"
  on public.calendars for delete using (
    id in (select get_my_calendar_ids_with_role(array['owner']))
  );

create policy "Members see calendar members"
  on public.calendar_members for select using (
    calendar_id in (select get_my_calendar_ids())
  );

create policy "Owners manage calendar members"
  on public.calendar_members for insert with check (
    calendar_id in (select get_my_calendar_ids_with_role(array['owner']))
    or user_id = auth.uid()
  );

create policy "Owners remove calendar members"
  on public.calendar_members for delete using (
    calendar_id in (select get_my_calendar_ids_with_role(array['owner']))
  );

create policy "Members see events"
  on public.calendar_events for select using (
    calendar_id in (select get_my_calendar_ids())
  );

create policy "Editors create events"
  on public.calendar_events for insert with check (
    calendar_id in (select get_my_calendar_ids_with_role(array['owner', 'editor']))
  );

create policy "Editors update events"
  on public.calendar_events for update using (
    calendar_id in (select get_my_calendar_ids_with_role(array['owner', 'editor']))
  );

create policy "Editors delete events"
  on public.calendar_events for delete using (
    calendar_id in (select get_my_calendar_ids_with_role(array['owner', 'editor']))
  );
