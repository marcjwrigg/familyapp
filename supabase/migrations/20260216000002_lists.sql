-- Family lists (shopping & to-do)

CREATE TABLE public.lists (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  type text NOT NULL DEFAULT 'todo' CHECK (type IN ('shopping','todo')),
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE public.list_members (
  list_id uuid NOT NULL REFERENCES public.lists(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'editor' CHECK (role IN ('owner','editor','viewer')),
  PRIMARY KEY (list_id, user_id)
);

CREATE TABLE public.list_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  list_id uuid NOT NULL REFERENCES public.lists(id) ON DELETE CASCADE,
  text text NOT NULL,
  completed boolean NOT NULL DEFAULT false,
  completed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  position integer NOT NULL DEFAULT 0,
  created_by uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX idx_list_items_list_id ON public.list_items(list_id);

-- Enable RLS
ALTER TABLE public.lists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.list_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.list_items ENABLE ROW LEVEL SECURITY;

-- SECURITY DEFINER helpers to avoid RLS recursion
CREATE OR REPLACE FUNCTION public.get_my_list_ids()
RETURNS SETOF uuid
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT list_id FROM list_members WHERE user_id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.get_my_list_ids_with_role(allowed_roles text[])
RETURNS SETOF uuid
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
STABLE
AS $$
  SELECT list_id FROM list_members WHERE user_id = auth.uid() AND role = ANY(allowed_roles);
$$;

-- Lists policies
CREATE POLICY "Users see own lists" ON public.lists FOR SELECT
  USING (id IN (SELECT get_my_list_ids()));

CREATE POLICY "Users create lists" ON public.lists FOR INSERT
  WITH CHECK (created_by = auth.uid());

CREATE POLICY "Owners update lists" ON public.lists FOR UPDATE
  USING (id IN (SELECT get_my_list_ids_with_role(ARRAY['owner'])));

CREATE POLICY "Owners delete lists" ON public.lists FOR DELETE
  USING (id IN (SELECT get_my_list_ids_with_role(ARRAY['owner'])));

-- List members policies
CREATE POLICY "Members see list members" ON public.list_members FOR SELECT
  USING (list_id IN (SELECT get_my_list_ids()));

CREATE POLICY "Owners manage list members" ON public.list_members FOR INSERT
  WITH CHECK (
    list_id IN (SELECT get_my_list_ids_with_role(ARRAY['owner']))
    OR user_id = auth.uid()
  );

CREATE POLICY "Owners remove list members" ON public.list_members FOR DELETE
  USING (list_id IN (SELECT get_my_list_ids_with_role(ARRAY['owner'])));

-- List items policies
CREATE POLICY "Members see list items" ON public.list_items FOR SELECT
  USING (list_id IN (SELECT get_my_list_ids()));

CREATE POLICY "Editors create items" ON public.list_items FOR INSERT
  WITH CHECK (list_id IN (SELECT get_my_list_ids_with_role(ARRAY['owner','editor'])));

CREATE POLICY "Editors update items" ON public.list_items FOR UPDATE
  USING (list_id IN (SELECT get_my_list_ids_with_role(ARRAY['owner','editor'])));

CREATE POLICY "Editors delete items" ON public.list_items FOR DELETE
  USING (list_id IN (SELECT get_my_list_ids_with_role(ARRAY['owner','editor'])));

-- Enable realtime for list_items
ALTER PUBLICATION supabase_realtime ADD TABLE public.list_items;
