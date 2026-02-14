"use client";

import { use, useEffect, useState } from "react";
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
import { MemberPicker } from "@/components/shared/member-picker";
import type { DocumentFolder } from "@/lib/supabase/types";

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

  useEffect(() => {
    getFolderDetails(folderId).then((details) => {
      setFolderDetails(details);
      if (details) setIsPublic(details.is_public);
    });
  }, [folderId, getFolderDetails]);

  async function togglePublic() {
    const { createClient } = await import("@/lib/supabase/client");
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

  const isEmpty = folders.length === 0 && documents.length === 0;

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
            No documents yet. Upload files or create folders.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {folders.length > 0 && (
            <div className="flex flex-col gap-2">
              {folders.map((folder) => (
                <FolderTree key={folder.id} folder={folder} />
              ))}
            </div>
          )}
          {documents.length > 0 && (
            <div className="flex flex-col gap-2">
              {documents.map((doc) => (
                <DocCard key={doc.id} document={doc} />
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
    </div>
  );
}
