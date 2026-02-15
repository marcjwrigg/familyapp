-- Chat reactions and message replies

-- Message reactions table
CREATE TABLE public.message_reactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id uuid NOT NULL REFERENCES public.messages(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  emoji text NOT NULL CHECK (emoji IN ('thumbsup','heart','laugh','surprised','sad','angry')),
  created_at timestamptz DEFAULT now(),
  UNIQUE (message_id, user_id, emoji)
);

CREATE INDEX idx_message_reactions_message_id ON public.message_reactions(message_id);

ALTER TABLE public.message_reactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members see reactions" ON public.message_reactions FOR SELECT
  USING (message_id IN (SELECT id FROM public.messages WHERE chat_id IN (SELECT get_my_chat_ids())));

CREATE POLICY "Members add reactions" ON public.message_reactions FOR INSERT
  WITH CHECK (user_id = auth.uid() AND message_id IN (SELECT id FROM public.messages WHERE chat_id IN (SELECT get_my_chat_ids())));

CREATE POLICY "Users remove own reactions" ON public.message_reactions FOR DELETE
  USING (user_id = auth.uid());

-- Add reply_to_id column to messages
ALTER TABLE public.messages ADD COLUMN reply_to_id uuid REFERENCES public.messages(id) ON DELETE SET NULL;

-- Enable realtime for reactions
ALTER PUBLICATION supabase_realtime ADD TABLE public.message_reactions;
