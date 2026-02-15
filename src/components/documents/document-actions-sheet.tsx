"use client";

import { Download, FolderInput, Pencil, Trash2 } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import type { Document } from "@/lib/supabase/types";

interface DocumentActionsSheetProps {
  document: Document | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRename: (doc: Document) => void;
  onMove: (doc: Document) => void;
  onDownload: (doc: Document) => void;
  onDelete: (doc: Document) => void;
}

export function DocumentActionsSheet({
  document,
  open,
  onOpenChange,
  onRename,
  onMove,
  onDownload,
  onDelete,
}: DocumentActionsSheetProps) {
  if (!document) return null;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="rounded-t-2xl">
        <SheetHeader>
          <SheetTitle className="text-left truncate">{document.name}</SheetTitle>
        </SheetHeader>
        <div className="flex flex-col gap-1 pt-2">
          <Button
            variant="ghost"
            className="justify-start gap-3 h-12"
            onClick={() => { onRename(document); onOpenChange(false); }}
          >
            <Pencil className="h-5 w-5" />
            Rename
          </Button>
          <Button
            variant="ghost"
            className="justify-start gap-3 h-12"
            onClick={() => { onMove(document); onOpenChange(false); }}
          >
            <FolderInput className="h-5 w-5" />
            Move
          </Button>
          <Button
            variant="ghost"
            className="justify-start gap-3 h-12"
            onClick={() => { onDownload(document); onOpenChange(false); }}
          >
            <Download className="h-5 w-5" />
            Download
          </Button>
          <Button
            variant="ghost"
            className="justify-start gap-3 h-12 text-destructive hover:text-destructive"
            onClick={() => { onDelete(document); onOpenChange(false); }}
          >
            <Trash2 className="h-5 w-5" />
            Delete
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
