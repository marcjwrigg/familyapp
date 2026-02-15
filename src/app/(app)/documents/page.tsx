"use client";

import { useMemo, useState } from "react";
import { FolderPlus, Upload } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/shared/page-header";
import { useDocuments } from "@/lib/hooks/use-documents";
import { FolderTree } from "@/components/documents/folder-tree";
import { DocCard } from "@/components/documents/doc-card";
import { UploadZone } from "@/components/documents/upload-zone";
import { DocumentSearch } from "@/components/documents/document-search";
import { DocumentActionsSheet } from "@/components/documents/document-actions-sheet";
import { FolderActionsSheet } from "@/components/documents/folder-actions-sheet";
import { FolderPickerDialog } from "@/components/documents/folder-picker-dialog";
import { createClient } from "@/lib/supabase/client";
import { downloadFile } from "@/lib/utils/download";
import type { Document, DocumentFolder } from "@/lib/supabase/types";

export default function DocumentsPage() {
  const {
    documents,
    folders,
    loading,
    uploadDocument,
    createFolder,
    renameDocument,
    renameFolder,
    moveDocument,
    deleteDocument,
    deleteFolder,
  } = useDocuments();
  const [folderDialogOpen, setFolderDialogOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [newFolderPublic, setNewFolderPublic] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [showUploadZone, setShowUploadZone] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  // Actions state
  const [actionsDoc, setActionsDoc] = useState<Document | null>(null);
  const [actionsFolder, setActionsFolder] = useState<DocumentFolder | null>(null);
  const [renameDialogOpen, setRenameDialogOpen] = useState(false);
  const [renameValue, setRenameValue] = useState("");
  const [renamingType, setRenamingType] = useState<"doc" | "folder">("doc");
  const [renamingId, setRenamingId] = useState<string>("");
  const [movePickerOpen, setMovePickerOpen] = useState(false);
  const [movingDocId, setMovingDocId] = useState<string>("");

  const handleUpload = async (files: FileList) => {
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        await uploadDocument(file);
      }
    } catch (error) {
      console.error("Upload failed:", error);
    } finally {
      setUploading(false);
      setShowUploadZone(false);
    }
  };

  const handleCreateFolder = async () => {
    if (!newFolderName.trim()) return;
    try {
      await createFolder(newFolderName.trim(), undefined, newFolderPublic);
      setNewFolderName("");
      setNewFolderPublic(false);
      setFolderDialogOpen(false);
    } catch (error) {
      console.error("Failed to create folder:", error);
    }
  };

  const handleDocRename = (doc: Document) => {
    setRenamingType("doc");
    setRenamingId(doc.id);
    setRenameValue(doc.name);
    setRenameDialogOpen(true);
  };

  const handleFolderRename = (folder: DocumentFolder) => {
    setRenamingType("folder");
    setRenamingId(folder.id);
    setRenameValue(folder.name);
    setRenameDialogOpen(true);
  };

  const handleRenameSubmit = async () => {
    if (!renameValue.trim()) return;
    try {
      if (renamingType === "doc") {
        await renameDocument(renamingId, renameValue.trim());
      } else {
        await renameFolder(renamingId, renameValue.trim());
      }
      setRenameDialogOpen(false);
    } catch (error) {
      console.error("Failed to rename:", error);
    }
  };

  const handleDocMove = (doc: Document) => {
    setMovingDocId(doc.id);
    setMovePickerOpen(true);
  };

  const handleMoveSelect = async (folderId: string | null) => {
    try {
      await moveDocument(movingDocId, folderId);
    } catch (error) {
      console.error("Failed to move document:", error);
    }
  };

  const handleDocDownload = async (doc: Document) => {
    const supabase = createClient();
    const { data } = await supabase.storage
      .from("documents")
      .createSignedUrl(doc.file_url, 300);
    if (data?.signedUrl) downloadFile(data.signedUrl, doc.name);
  };

  const handleDocDelete = async (doc: Document) => {
    try {
      await deleteDocument(doc.id);
    } catch (error) {
      console.error("Failed to delete document:", error);
    }
  };

  const handleFolderDelete = async (folder: DocumentFolder) => {
    try {
      await deleteFolder(folder.id);
    } catch (error) {
      console.error("Failed to delete folder:", error);
    }
  };

  // Filter by search query
  const filteredDocuments = useMemo(() => {
    if (!searchQuery.trim()) return documents;
    const lower = searchQuery.toLowerCase();
    return documents.filter((d) => d.name.toLowerCase().includes(lower));
  }, [documents, searchQuery]);

  const filteredFolders = useMemo(() => {
    if (!searchQuery.trim()) return folders;
    const lower = searchQuery.toLowerCase();
    return folders.filter((f) => f.name.toLowerCase().includes(lower));
  }, [folders, searchQuery]);

  const isEmpty = filteredFolders.length === 0 && filteredDocuments.length === 0;

  return (
    <div className="flex flex-col gap-6 p-4 pb-24">
      <PageHeader
        title="Documents"
        action={
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setFolderDialogOpen(true)}
            >
              <FolderPlus className="h-5 w-5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setShowUploadZone((prev) => !prev)}
            >
              <Upload className="h-5 w-5" />
            </Button>
          </div>
        }
      />

      <DocumentSearch value={searchQuery} onChange={setSearchQuery} />

      {showUploadZone && (
        <UploadZone onUpload={handleUpload} uploading={uploading} />
      )}

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <p className="text-sm text-muted-foreground">Loading...</p>
        </div>
      ) : isEmpty ? (
        <div className="flex flex-col items-center justify-center py-12">
          <p className="text-sm text-muted-foreground">
            {searchQuery ? "No matching documents." : "No documents yet. Upload files or create folders."}
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {filteredFolders.length > 0 && (
            <div className="flex flex-col gap-2">
              {filteredFolders.map((folder) => (
                <FolderTree
                  key={folder.id}
                  folder={folder}
                  onLongPress={setActionsFolder}
                />
              ))}
            </div>
          )}
          {filteredDocuments.length > 0 && (
            <div className="flex flex-col gap-2">
              {filteredDocuments.map((doc) => (
                <DocCard
                  key={doc.id}
                  document={doc}
                  onLongPress={setActionsDoc}
                />
              ))}
            </div>
          )}
        </div>
      )}

      <Dialog open={folderDialogOpen} onOpenChange={setFolderDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New Folder</DialogTitle>
          </DialogHeader>
          <Input
            placeholder="Folder name"
            value={newFolderName}
            onChange={(e) => setNewFolderName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleCreateFolder();
            }}
          />
          <div className="flex items-center justify-between">
            <Label htmlFor="folder-public" className="text-sm">
              Share with everyone
            </Label>
            <Switch
              id="folder-public"
              checked={newFolderPublic}
              onCheckedChange={setNewFolderPublic}
            />
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setFolderDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button onClick={handleCreateFolder} disabled={!newFolderName.trim()}>
              Create
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Rename dialog */}
      <Dialog open={renameDialogOpen} onOpenChange={setRenameDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rename</DialogTitle>
          </DialogHeader>
          <Input
            value={renameValue}
            onChange={(e) => setRenameValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleRenameSubmit();
            }}
            autoFocus
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setRenameDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleRenameSubmit} disabled={!renameValue.trim()}>
              Rename
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Document actions sheet */}
      <DocumentActionsSheet
        document={actionsDoc}
        open={!!actionsDoc}
        onOpenChange={(open) => { if (!open) setActionsDoc(null); }}
        onRename={handleDocRename}
        onMove={handleDocMove}
        onDownload={handleDocDownload}
        onDelete={handleDocDelete}
      />

      {/* Folder actions sheet */}
      <FolderActionsSheet
        folder={actionsFolder}
        open={!!actionsFolder}
        onOpenChange={(open) => { if (!open) setActionsFolder(null); }}
        onRename={handleFolderRename}
        onDelete={handleFolderDelete}
      />

      {/* Move folder picker */}
      <FolderPickerDialog
        open={movePickerOpen}
        onOpenChange={setMovePickerOpen}
        onSelect={handleMoveSelect}
      />
    </div>
  );
}
