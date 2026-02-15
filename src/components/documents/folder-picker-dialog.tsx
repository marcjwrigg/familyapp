"use client";

import { useCallback, useEffect, useState } from "react";
import { Folder, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { createClient } from "@/lib/supabase/client";
import type { DocumentFolder } from "@/lib/supabase/types";

interface FolderPickerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSelect: (folderId: string | null) => void;
  excludeFolderId?: string;
}

export function FolderPickerDialog({
  open,
  onOpenChange,
  onSelect,
  excludeFolderId,
}: FolderPickerDialogProps) {
  const [currentParent, setCurrentParent] = useState<string | null>(null);
  const [folders, setFolders] = useState<DocumentFolder[]>([]);
  const [loading, setLoading] = useState(false);
  const [parentStack, setParentStack] = useState<(string | null)[]>([]);

  const fetchFolders = useCallback(async (parentId: string | null) => {
    setLoading(true);
    const supabase = createClient();
    const query = supabase
      .from("document_folders")
      .select("*")
      .order("name", { ascending: true });

    if (parentId) {
      query.eq("parent_id", parentId);
    } else {
      query.is("parent_id", null);
    }

    const { data } = await query;
    setFolders((data ?? []).filter((f) => f.id !== excludeFolderId));
    setLoading(false);
  }, [excludeFolderId]);

  useEffect(() => {
    if (open) {
      setCurrentParent(null);
      setParentStack([]);
      fetchFolders(null);
    }
  }, [open, fetchFolders]);

  const navigateInto = (folderId: string) => {
    setParentStack((prev) => [...prev, currentParent]);
    setCurrentParent(folderId);
    fetchFolders(folderId);
  };

  const navigateBack = () => {
    const prev = parentStack[parentStack.length - 1] ?? null;
    setParentStack((s) => s.slice(0, -1));
    setCurrentParent(prev);
    fetchFolders(prev);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Move to folder</DialogTitle>
        </DialogHeader>

        <div className="flex flex-col gap-1 min-h-[200px]">
          {parentStack.length > 0 && (
            <Button
              variant="ghost"
              className="justify-start gap-2"
              onClick={navigateBack}
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </Button>
          )}

          {loading ? (
            <p className="text-sm text-muted-foreground text-center py-8">Loading...</p>
          ) : folders.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">
              No subfolders here.
            </p>
          ) : (
            folders.map((folder) => (
              <Button
                key={folder.id}
                variant="ghost"
                className="justify-start gap-2"
                onClick={() => navigateInto(folder.id)}
              >
                <Folder className="h-4 w-4 text-primary" />
                {folder.name}
              </Button>
            ))
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={() => { onSelect(currentParent); onOpenChange(false); }}>
            {currentParent ? "Move Here" : "Move to Root"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
