create table public.calendars (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  color text default '#3b82f6',
  created_by uuid references public.profiles(id),
  created_at timestamptz default now()
);

create table public.calendar_members (
  calendar_id uuid references public.calendars(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete cascade,
  role text default 'viewer' check (role in ('owner', 'editor', 'viewer')),
  primary key (calendar_id, user_id)
);

create table public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  calendar_id uuid references public.calendars(id) on delete cascade,
  title text not null,
  description text,
  start_time timestamptz not null,
  end_time timestamptz not null,
  all_day boolean default false,
  location text,
  recurrence_rule text,
  created_by uuid references public.profiles(id),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index idx_events_calendar on public.calendar_events(calendar_id, start_time);

-- RLS
alter table public.calendars enable row level security;
alter table public.calendar_members enable row level security;
alter table public.calendar_events enable row level security;

create policy "Users see own calendars"
  on public.calendars for select using (
    id in (select calendar_id from public.calendar_members where user_id = auth.uid())
  );
create policy "Users create calendars"
  on public.calendars for insert with check (
    created_by = auth.uid()
  );
create policy "Owners update calendars"
  on public.calendars for update using (
    id in (select calendar_id from public.calendar_members where user_id = auth.uid() and role = 'owner')
  );
create policy "Owners delete calendars"
  on public.calendars for delete using (
    id in (select calendar_id from public.calendar_members where user_id = auth.uid() and role = 'owner')
  );
create policy "Members see calendar members"
  on public.calendar_members for select using (
    calendar_id in (select calendar_id from public.calendar_members where user_id = auth.uid())
  );
create policy "Owners manage calendar members"
  on public.calendar_members for insert with check (
    calendar_id in (select calendar_id from public.calendar_members where user_id = auth.uid() and role = 'owner')
    or user_id = auth.uid()
  );
create policy "Owners remove calendar members"
  on public.calendar_members for delete using (
    calendar_id in (select calendar_id from public.calendar_members where user_id = auth.uid() and role = 'owner')
  );
create policy "Members see events"
  on public.calendar_events for select using (
    calendar_id in (select calendar_id from public.calendar_members where user_id = auth.uid())
  );
create policy "Editors create events"
  on public.calendar_events for insert with check (
    calendar_id in (select calendar_id from public.calendar_members where user_id = auth.uid() and role in ('owner', 'editor'))
  );
create policy "Editors update events"
  on public.calendar_events for update using (
    calendar_id in (select calendar_id from public.calendar_members where user_id = auth.uid() and role in ('owner', 'editor'))
  );
create policy "Editors delete events"
  on public.calendar_events for delete using (
    calendar_id in (select calendar_id from public.calendar_members where user_id = auth.uid() and role in ('owner', 'editor'))
  );
