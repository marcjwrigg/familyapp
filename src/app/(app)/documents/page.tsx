"use client";

import { useState } from "react";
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

export default function DocumentsPage() {
  const { documents, folders, loading, uploadDocument, createFolder } =
    useDocuments();
  const [folderDialogOpen, setFolderDialogOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [newFolderPublic, setNewFolderPublic] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [showUploadZone, setShowUploadZone] = useState(false);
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

  const isEmpty = folders.length === 0 && documents.length === 0;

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
    </div>
  );
}
