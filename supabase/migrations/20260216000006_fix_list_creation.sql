-- Allow list creators to see their own lists (needed for insert...select chain
-- before the list_members row exists)
CREATE POLICY "Creators see own lists" ON public.lists FOR SELECT
  USING (created_by = auth.uid());
