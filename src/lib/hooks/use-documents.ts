"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { withRetry } from "@/lib/utils/retry";
import type { Document, DocumentFolder } from "@/lib/supabase/types";

export function useDocuments(folderId?: string) {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [folders, setFolders] = useState<DocumentFolder[]>([]);
  const [loading, setLoading] = useState(true);
  const supabase = createClient();

  const fetchDocuments = useCallback(async () => {
    setLoading(true);
    try {
      const [docsResult, foldersResult] = await withRetry(async () => {
        const docsQuery = supabase
          .from("documents")
          .select("*")
          .order("created_at", { ascending: false });
        const foldersQuery = supabase
          .from("document_folders")
          .select("*")
          .order("name", { ascending: true });

        if (folderId) {
          docsQuery.eq("folder_id", folderId);
          foldersQuery.eq("parent_id", folderId);
        } else {
          docsQuery.is("folder_id", null);
          foldersQuery.is("parent_id", null);
        }

        return Promise.all([docsQuery, foldersQuery]);
      });

      if (docsResult.error) throw docsResult.error;
      if (foldersResult.error) throw foldersResult.error;

      setDocuments(docsResult.data ?? []);
      setFolders(foldersResult.data ?? []);
    } catch (error) {
      console.error("Error fetching documents:", error);
    } finally {
      setLoading(false);
    }
  }, [folderId, supabase]);

  useEffect(() => {
    fetchDocuments();
  }, [fetchDocuments]);

  const uploadDocument = useCallback(
    async (file: File, targetFolderId?: string) => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const timestamp = Date.now();
      const filePath = `${user.id}/${timestamp}-${file.name}`;

      const { error: uploadError } = await supabase.storage
        .from("documents")
        .upload(filePath, file);

      if (uploadError) throw uploadError;

      const { error: insertError } = await supabase
        .from("documents")
        .insert({
          name: file.name,
          file_url: filePath,
          file_type: file.type,
          file_size: file.size,
          folder_id: targetFolderId ?? folderId ?? null,
          uploaded_by: user.id,
        });

      if (insertError) throw insertError;

      await fetchDocuments();
    },
    [folderId, supabase, fetchDocuments],
  );

  const createFolder = useCallback(
    async (name: string, parentId?: string, isPublic?: boolean) => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const { error } = await supabase.from("document_folders").insert({
        name,
        parent_id: parentId ?? folderId ?? null,
        is_public: isPublic ?? false,
        created_by: user.id,
      });

      if (error) throw error;

      await fetchDocuments();
    },
    [folderId, supabase, fetchDocuments],
  );

  const shareFolder = useCallback(
    async (targetFolderId: string, userIds: string[]) => {
      const { error } = await supabase.from("folder_shares").upsert(
        userIds.map((userId) => ({
          folder_id: targetFolderId,
          user_id: userId,
          permission: "editor" as const,
        })),
        { onConflict: "folder_id,user_id" },
      );
      if (error) throw error;
    },
    [supabase],
  );

  const unshareFolder = useCallback(
    async (targetFolderId: string, userIds: string[]) => {
      const { error } = await supabase
        .from("folder_shares")
        .delete()
        .eq("folder_id", targetFolderId)
        .in("user_id", userIds);
      if (error) throw error;
    },
    [supabase],
  );

  const getFolderShares = useCallback(
    async (targetFolderId: string): Promise<string[]> => {
      const { data, error } = await supabase
        .from("folder_shares")
        .select("user_id")
        .eq("folder_id", targetFolderId);
      if (error) throw error;
      return (data ?? []).map((row) => row.user_id);
    },
    [supabase],
  );

  const getFolderDetails = useCallback(
    async (targetFolderId: string): Promise<DocumentFolder | null> => {
      const { data, error } = await supabase
        .from("document_folders")
        .select("*")
        .eq("id", targetFolderId)
        .single();
      if (error) return null;
      return data;
    },
    [supabase],
  );

  const renameDocument = useCallback(
    async (documentId: string, newName: string) => {
      const { error } = await supabase
        .from("documents")
        .update({ name: newName, updated_at: new Date().toISOString() })
        .eq("id", documentId);
      if (error) throw error;
      await fetchDocuments();
    },
    [supabase, fetchDocuments],
  );

  const renameFolder = useCallback(
    async (targetFolderId: string, newName: string) => {
      const { error } = await supabase
        .from("document_folders")
        .update({ name: newName })
        .eq("id", targetFolderId);
      if (error) throw error;
      await fetchDocuments();
    },
    [supabase, fetchDocuments],
  );

  const moveDocument = useCallback(
    async (documentId: string, newFolderId: string | null) => {
      const { error } = await supabase
        .from("documents")
        .update({ folder_id: newFolderId, updated_at: new Date().toISOString() })
        .eq("id", documentId);
      if (error) throw error;
      await fetchDocuments();
    },
    [supabase, fetchDocuments],
  );

  const deleteDocument = useCallback(
    async (documentId: string) => {
      const { error } = await supabase
        .from("documents")
        .delete()
        .eq("id", documentId);
      if (error) throw error;
      setDocuments((prev) => prev.filter((d) => d.id !== documentId));
    },
    [supabase],
  );

  const deleteFolder = useCallback(
    async (targetFolderId: string) => {
      const { error } = await supabase
        .from("document_folders")
        .delete()
        .eq("id", targetFolderId);
      if (error) throw error;
      setFolders((prev) => prev.filter((f) => f.id !== targetFolderId));
    },
    [supabase],
  );

  return {
    documents,
    folders,
    loading,
    uploadDocument,
    createFolder,
    shareFolder,
    unshareFolder,
    getFolderShares,
    getFolderDetails,
    renameDocument,
    renameFolder,
    moveDocument,
    deleteDocument,
    deleteFolder,
    refetch: fetchDocuments,
  };
}
