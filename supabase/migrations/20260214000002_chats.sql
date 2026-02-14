create table public.chats (
  id uuid primary key default gen_random_uuid(),
  name text,
  is_group boolean default false,
  created_by uuid references public.profiles(id),
  created_at timestamptz default now()
);

create table public.chat_members (
  chat_id uuid references public.chats(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete cascade,
  role text default 'member' check (role in ('admin', 'member')),
  joined_at timestamptz default now(),
  last_read_at timestamptz default now(),
  primary key (chat_id, user_id)
);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  chat_id uuid references public.chats(id) on delete cascade,
  sender_id uuid references public.profiles(id),
  content text,
  type text default 'text' check (type in ('text', 'image', 'file', 'system')),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table public.message_attachments (
  id uuid primary key default gen_random_uuid(),
  message_id uuid references public.messages(id) on delete cascade,
  file_url text not null,
  file_name text not null,
  file_type text not null,
  file_size bigint,
  thumbnail_url text,
  created_at timestamptz default now()
);

create index idx_messages_chat_id on public.messages(chat_id, created_at desc);
create index idx_chat_members_user_id on public.chat_members(user_id);

-- RLS
alter table public.chats enable row level security;
alter table public.chat_members enable row level security;
alter table public.messages enable row level security;
alter table public.message_attachments enable row level security;

create policy "Users see own chats"
  on public.chats for select using (
    id in (select chat_id from public.chat_members where user_id = auth.uid())
  );
create policy "Users can create chats"
  on public.chats for insert with check (
    created_by = auth.uid()
  );
create policy "Members see chat members"
  on public.chat_members for select using (
    chat_id in (select chat_id from public.chat_members where user_id = auth.uid())
  );
create policy "Chat creators add members"
  on public.chat_members for insert with check (
    chat_id in (select id from public.chats where created_by = auth.uid())
    or user_id = auth.uid()
  );
create policy "Members see messages"
  on public.messages for select using (
    chat_id in (select chat_id from public.chat_members where user_id = auth.uid())
  );
create policy "Members send messages"
  on public.messages for insert with check (
    sender_id = auth.uid() and
    chat_id in (select chat_id from public.chat_members where user_id = auth.uid())
  );
create policy "See attachments for visible messages"
  on public.message_attachments for select using (
    message_id in (select id from public.messages where chat_id in (
      select chat_id from public.chat_members where user_id = auth.uid()
    ))
  );
create policy "Members add attachments"
  on public.message_attachments for insert with check (
    message_id in (select id from public.messages where sender_id = auth.uid())
  );
create policy "Members update last_read_at"
  on public.chat_members for update using (
    user_id = auth.uid()
  );
