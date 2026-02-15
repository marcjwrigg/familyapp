"use client";

import { Pencil, Trash2 } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import type { DocumentFolder } from "@/lib/supabase/types";

interface FolderActionsSheetProps {
  folder: DocumentFolder | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRename: (folder: DocumentFolder) => void;
  onDelete: (folder: DocumentFolder) => void;
}

export function FolderActionsSheet({
  folder,
  open,
  onOpenChange,
  onRename,
  onDelete,
}: FolderActionsSheetProps) {
  if (!folder) return null;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="rounded-t-2xl">
        <SheetHeader>
          <SheetTitle className="text-left truncate">{folder.name}</SheetTitle>
        </SheetHeader>
        <div className="flex flex-col gap-1 pt-2">
          <Button
            variant="ghost"
            className="justify-start gap-3 h-12"
            onClick={() => { onRename(folder); onOpenChange(false); }}
          >
            <Pencil className="h-5 w-5" />
            Rename
          </Button>
          <Button
            variant="ghost"
            className="justify-start gap-3 h-12 text-destructive hover:text-destructive"
            onClick={() => { onDelete(folder); onOpenChange(false); }}
          >
            <Trash2 className="h-5 w-5" />
            Delete
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
