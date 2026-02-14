create table public.document_folders (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  parent_id uuid references public.document_folders(id) on delete cascade,
  created_by uuid references public.profiles(id),
  created_at timestamptz default now()
);

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  file_url text not null,
  file_type text not null,
  file_size bigint,
  folder_id uuid references public.document_folders(id) on delete set null,
  uploaded_by uuid references public.profiles(id),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table public.document_shares (
  document_id uuid references public.documents(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete cascade,
  permission text default 'viewer' check (permission in ('owner', 'editor', 'viewer')),
  primary key (document_id, user_id)
);

create table public.folder_shares (
  folder_id uuid references public.document_folders(id) on delete cascade,
  user_id uuid references public.profiles(id) on delete cascade,
  permission text default 'viewer' check (permission in ('owner', 'editor', 'viewer')),
  primary key (folder_id, user_id)
);

-- RLS
alter table public.documents enable row level security;
alter table public.document_shares enable row level security;
alter table public.document_folders enable row level security;
alter table public.folder_shares enable row level security;

create policy "Users see own documents"
  on public.documents for select using (
    uploaded_by = auth.uid() or
    id in (select document_id from public.document_shares where user_id = auth.uid())
  );
create policy "Users upload documents"
  on public.documents for insert with check (
    uploaded_by = auth.uid()
  );
create policy "Owners update documents"
  on public.documents for update using (
    uploaded_by = auth.uid() or
    id in (select document_id from public.document_shares where user_id = auth.uid() and permission in ('owner', 'editor'))
  );
create policy "Owners delete documents"
  on public.documents for delete using (
    uploaded_by = auth.uid()
  );
create policy "Users see own folders"
  on public.document_folders for select using (
    created_by = auth.uid() or
    id in (select folder_id from public.folder_shares where user_id = auth.uid())
  );
create policy "Users create folders"
  on public.document_folders for insert with check (
    created_by = auth.uid()
  );
create policy "Owners update folders"
  on public.document_folders for update using (
    created_by = auth.uid()
  );
create policy "Owners delete folders"
  on public.document_folders for delete using (
    created_by = auth.uid()
  );
create policy "Users see document shares"
  on public.document_shares for select using (
    user_id = auth.uid() or
    document_id in (select id from public.documents where uploaded_by = auth.uid())
  );
create policy "Owners manage document shares"
  on public.document_shares for insert with check (
    document_id in (select id from public.documents where uploaded_by = auth.uid())
  );
create policy "Owners remove document shares"
  on public.document_shares for delete using (
    document_id in (select id from public.documents where uploaded_by = auth.uid())
  );
create policy "Users see folder shares"
  on public.folder_shares for select using (
    user_id = auth.uid() or
    folder_id in (select id from public.document_folders where created_by = auth.uid())
  );
create policy "Owners manage folder shares"
  on public.folder_shares for insert with check (
    folder_id in (select id from public.document_folders where created_by = auth.uid())
  );
create policy "Owners remove folder shares"
  on public.folder_shares for delete using (
    folder_id in (select id from public.document_folders where created_by = auth.uid())
  );
