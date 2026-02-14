-- Fix cross-table RLS recursion between documents <-> document_shares
-- and document_folders <-> folder_shares.

-- ============================================================
-- Helper functions
-- ============================================================

create or replace function public.get_my_shared_document_ids()
returns setof uuid
language sql
security definer
set search_path = public
stable
as $$
  select document_id from document_shares where user_id = auth.uid();
$$;

create or replace function public.get_my_shared_folder_ids()
returns setof uuid
language sql
security definer
set search_path = public
stable
as $$
  select folder_id from folder_shares where user_id = auth.uid();
$$;

create or replace function public.get_my_owned_document_ids()
returns setof uuid
language sql
security definer
set search_path = public
stable
as $$
  select id from documents where uploaded_by = auth.uid();
$$;

create or replace function public.get_my_owned_folder_ids()
returns setof uuid
language sql
security definer
set search_path = public
stable
as $$
  select id from document_folders where created_by = auth.uid();
$$;

-- ============================================================
-- Drop affected policies
-- ============================================================

drop policy if exists "Users see own documents" on public.documents;
drop policy if exists "Owners update documents" on public.documents;

drop policy if exists "Users see own folders" on public.document_folders;

drop policy if exists "Users see document shares" on public.document_shares;
drop policy if exists "Owners manage document shares" on public.document_shares;
drop policy if exists "Owners remove document shares" on public.document_shares;

drop policy if exists "Users see folder shares" on public.folder_shares;
drop policy if exists "Owners manage folder shares" on public.folder_shares;
drop policy if exists "Owners remove folder shares" on public.folder_shares;

-- ============================================================
-- Recreate policies using helper functions
-- ============================================================

create policy "Users see own documents"
  on public.documents for select using (
    uploaded_by = auth.uid() or
    id in (select get_my_shared_document_ids())
  );

create policy "Owners update documents"
  on public.documents for update using (
    uploaded_by = auth.uid() or
    id in (select get_my_shared_document_ids())
  );

create policy "Users see own folders"
  on public.document_folders for select using (
    created_by = auth.uid() or
    id in (select get_my_shared_folder_ids())
  );

create policy "Users see document shares"
  on public.document_shares for select using (
    user_id = auth.uid() or
    document_id in (select get_my_owned_document_ids())
  );

create policy "Owners manage document shares"
  on public.document_shares for insert with check (
    document_id in (select get_my_owned_document_ids())
  );

create policy "Owners remove document shares"
  on public.document_shares for delete using (
    document_id in (select get_my_owned_document_ids())
  );

create policy "Users see folder shares"
  on public.folder_shares for select using (
    user_id = auth.uid() or
    folder_id in (select get_my_owned_folder_ids())
  );

create policy "Owners manage folder shares"
  on public.folder_shares for insert with check (
    folder_id in (select get_my_owned_folder_ids())
  );

create policy "Owners remove folder shares"
  on public.folder_shares for delete using (
    folder_id in (select get_my_owned_folder_ids())
  );
