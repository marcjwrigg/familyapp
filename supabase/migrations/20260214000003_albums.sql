create table public.albums (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text,
  cover_photo_url text,
  created_by uuid references public.profiles(id),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table public.album_members (
  album_id uuid references public.albums(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete cascade,
  role text default 'viewer' check (role in ('owner', 'editor', 'viewer')),
  primary key (album_id, user_id)
);

create table public.album_photos (
  id uuid primary key default gen_random_uuid(),
  album_id uuid references public.albums(id) on delete cascade,
  uploaded_by uuid references public.profiles(id),
  file_url text not null,
  thumbnail_url text not null,
  caption text,
  width int,
  height int,
  taken_at timestamptz,
  created_at timestamptz default now()
);

create index idx_album_photos_album on public.album_photos(album_id, created_at desc);

-- RLS
alter table public.albums enable row level security;
alter table public.album_members enable row level security;
alter table public.album_photos enable row level security;

create policy "Users see own albums"
  on public.albums for select using (
    id in (select album_id from public.album_members where user_id = auth.uid())
  );
create policy "Users create albums"
  on public.albums for insert with check (
    created_by = auth.uid()
  );
create policy "Owners/editors manage albums"
  on public.albums for update using (
    id in (select album_id from public.album_members where user_id = auth.uid() and role in ('owner', 'editor'))
  );
create policy "Owners delete albums"
  on public.albums for delete using (
    id in (select album_id from public.album_members where user_id = auth.uid() and role = 'owner')
  );
create policy "Members see album members"
  on public.album_members for select using (
    album_id in (select album_id from public.album_members where user_id = auth.uid())
  );
create policy "Owners manage album members"
  on public.album_members for insert with check (
    album_id in (select album_id from public.album_members where user_id = auth.uid() and role = 'owner')
    or user_id = auth.uid()
  );
create policy "Owners remove album members"
  on public.album_members for delete using (
    album_id in (select album_id from public.album_members where user_id = auth.uid() and role = 'owner')
  );
create policy "Members see album photos"
  on public.album_photos for select using (
    album_id in (select album_id from public.album_members where user_id = auth.uid())
  );
create policy "Owners/editors add photos"
  on public.album_photos for insert with check (
    album_id in (select album_id from public.album_members where user_id = auth.uid() and role in ('owner', 'editor'))
  );
create policy "Owners/editors delete photos"
  on public.album_photos for delete using (
    album_id in (select album_id from public.album_members where user_id = auth.uid() and role in ('owner', 'editor'))
  );
