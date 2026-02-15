"use client";

import { use, useEffect, useMemo, useState } from "react";
import { FolderPlus, Upload, Share2, Globe } from "lucide-react";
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
import { MemberPicker } from "@/components/shared/member-picker";
import { createClient } from "@/lib/supabase/client";
import { downloadFile } from "@/lib/utils/download";
import type { Document, DocumentFolder } from "@/lib/supabase/types";

export default function FolderPage({
  params,
}: {
  params: Promise<{ folderId: string }>;
}) {
  const { folderId } = use(params);
  const {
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
  } = useDocuments(folderId);
  const [folderDialogOpen, setFolderDialogOpen] = useState(false);
  const [shareDialogOpen, setShareDialogOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [uploading, setUploading] = useState(false);
  const [showUploadZone, setShowUploadZone] = useState(false);
  const [sharedWith, setSharedWith] = useState<string[]>([]);
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [folderDetails, setFolderDetails] = useState<DocumentFolder | null>(
    null,
  );
  const [isPublic, setIsPublic] = useState(false);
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

  useEffect(() => {
    getFolderDetails(folderId).then((details) => {
      setFolderDetails(details);
      if (details) setIsPublic(details.is_public);
    });
  }, [folderId, getFolderDetails]);

  async function togglePublic() {
    const supabase = createClient();
    const newVal = !isPublic;
    const { error } = await supabase
      .from("document_folders")
      .update({ is_public: newVal })
      .eq("id", folderId);
    if (!error) setIsPublic(newVal);
  }

  const handleUpload = async (files: FileList) => {
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        await uploadDocument(file, folderId);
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
      await createFolder(newFolderName.trim(), folderId);
      setNewFolderName("");
      setFolderDialogOpen(false);
    } catch (error) {
      console.error("Failed to create folder:", error);
    }
  };

  const handleOpenShare = async () => {
    try {
      const currentShares = await getFolderShares(folderId);
      setSharedWith(currentShares);
      setSelectedMembers(currentShares);
      setShareDialogOpen(true);
    } catch (error) {
      console.error("Failed to load shares:", error);
    }
  };

  const handleSaveShares = async () => {
    setSaving(true);
    try {
      const toAdd = selectedMembers.filter((id) => !sharedWith.includes(id));
      const toRemove = sharedWith.filter(
        (id) => !selectedMembers.includes(id),
      );

      if (toAdd.length > 0) await shareFolder(folderId, toAdd);
      if (toRemove.length > 0) await unshareFolder(folderId, toRemove);

      setShareDialogOpen(false);
    } catch (error) {
      console.error("Failed to update shares:", error);
    } finally {
      setSaving(false);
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

  const handleMoveSelect = async (targetFolderId: string | null) => {
    try {
      await moveDocument(movingDocId, targetFolderId);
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
        title={folderDetails?.name ?? "Folder"}
        backHref="/documents"
        action={
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              onClick={togglePublic}
              title={isPublic ? "Make private" : "Make public"}
            >
              <Globe className={`h-5 w-5 ${isPublic ? "text-primary" : ""}`} />
            </Button>
            <Button variant="ghost" size="icon" onClick={handleOpenShare}>
              <Share2 className="h-5 w-5" />
            </Button>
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

      {/* New Folder Dialog */}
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
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setFolderDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button
              onClick={handleCreateFolder}
              disabled={!newFolderName.trim()}
            >
              Create
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Share Folder Dialog */}
      <Dialog open={shareDialogOpen} onOpenChange={setShareDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Share Folder</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Select family members to share this folder with.
          </p>
          <MemberPicker
            selectedIds={selectedMembers}
            onSelectionChange={setSelectedMembers}
          />
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShareDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button onClick={handleSaveShares} disabled={saving}>
              {saving ? "Saving..." : "Save"}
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
