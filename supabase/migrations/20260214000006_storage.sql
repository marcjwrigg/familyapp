-- Chat attachments
insert into storage.buckets (id, name, public) values ('chat-attachments', 'chat-attachments', false);

-- Album photos
insert into storage.buckets (id, name, public) values ('album-photos', 'album-photos', false);

-- Documents
insert into storage.buckets (id, name, public) values ('documents', 'documents', false);

-- Photo backups — private per user
insert into storage.buckets (id, name, public) values ('backups', 'backups', false);

-- Avatars — public bucket for profile pictures
insert into storage.buckets (id, name, public) values ('avatars', 'avatars', true);

-- Storage policies: chat-attachments
create policy "Authenticated users upload chat attachments"
  on storage.objects for insert with check (
    bucket_id = 'chat-attachments' and auth.role() = 'authenticated'
  );
create policy "Authenticated users read chat attachments"
  on storage.objects for select using (
    bucket_id = 'chat-attachments' and auth.role() = 'authenticated'
  );

-- Storage policies: album-photos
create policy "Authenticated users upload album photos"
  on storage.objects for insert with check (
    bucket_id = 'album-photos' and auth.role() = 'authenticated'
  );
create policy "Authenticated users read album photos"
  on storage.objects for select using (
    bucket_id = 'album-photos' and auth.role() = 'authenticated'
  );

-- Storage policies: documents
create policy "Authenticated users upload documents"
  on storage.objects for insert with check (
    bucket_id = 'documents' and auth.role() = 'authenticated'
  );
create policy "Authenticated users read documents"
  on storage.objects for select using (
    bucket_id = 'documents' and auth.role() = 'authenticated'
  );

-- Storage policies: backups — users can only write to their own folder
create policy "Users upload to own backup folder"
  on storage.objects for insert with check (
    bucket_id = 'backups' and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Storage policies: avatars
create policy "Anyone can read avatars"
  on storage.objects for select using (
    bucket_id = 'avatars'
  );
create policy "Authenticated users upload avatars"
  on storage.objects for insert with check (
    bucket_id = 'avatars' and auth.role() = 'authenticated'
  );
create policy "Users update own avatar"
  on storage.objects for update using (
    bucket_id = 'avatars' and auth.uid()::text = (storage.foldername(name))[1]
  );
