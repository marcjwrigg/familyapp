-- Improve document delete policies to allow shared members
-- Also update folder policies to allow shared editors

-- Drop existing delete policies
DROP POLICY IF EXISTS "Owners delete documents" ON public.documents;
DROP POLICY IF EXISTS "Owners delete folders" ON public.document_folders;
DROP POLICY IF EXISTS "Owners update folders" ON public.document_folders;

-- Recreate with broader access
CREATE POLICY "Users delete documents" ON public.documents FOR DELETE
  USING (
    uploaded_by = auth.uid() OR
    id IN (SELECT get_my_shared_document_ids())
  );

CREATE POLICY "Users update folders" ON public.document_folders FOR UPDATE
  USING (
    created_by = auth.uid() OR
    id IN (SELECT get_my_shared_folder_ids())
  );

CREATE POLICY "Users delete folders" ON public.document_folders FOR DELETE
  USING (
    created_by = auth.uid()
  );
