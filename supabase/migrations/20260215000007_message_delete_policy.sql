-- Allow users to delete their own messages
CREATE POLICY "Users delete own messages"
  ON public.messages FOR DELETE
  USING (sender_id = auth.uid());
