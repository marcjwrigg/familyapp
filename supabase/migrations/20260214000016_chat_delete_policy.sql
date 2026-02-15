-- Allow chat creators to delete their chats
create policy "Creators can delete chats"
  on public.chats for delete using (
    created_by = auth.uid()
  );
