-- Message editing support

ALTER TABLE public.messages ADD COLUMN IF NOT EXISTS edited_at timestamptz;

-- Allow users to edit their own messages
CREATE POLICY "Users edit own messages" ON public.messages FOR UPDATE
  USING (sender_id = auth.uid()) WITH CHECK (sender_id = auth.uid());
