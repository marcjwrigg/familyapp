-- Allow chat admins to remove members, or members to leave
create policy "Admins remove chat members or self-leave"
  on public.chat_members for delete using (
    chat_id in (select id from public.chats where created_by = auth.uid())
    or user_id = auth.uid()
  );
