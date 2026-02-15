"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { CheckSquare, Download, Loader2, Plus, Users, Globe, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PageHeader } from "@/components/shared/page-header";
import { PhotoGrid } from "@/components/albums/photo-grid";
import { PhotoViewer } from "@/components/albums/photo-viewer";
import { MembersDialog } from "@/components/shared/members-dialog";
import { useAlbumPhotos } from "@/lib/hooks/use-album";
import { useMembers, ALBUM_MEMBERS_CONFIG } from "@/lib/hooks/use-members";
import { savePhotos } from "@/lib/utils/download";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";

export default function AlbumDetailPage() {
  const params = useParams<{ albumId: string }>();
  const albumId = params.albumId;

  const { photos, loading, uploading, uploadProgress, uploadPhotos, setCoverPhoto, deletePhoto } =
    useAlbumPhotos(albumId);
  const {
    members,
    currentUserId,
    isOwner,
    loading: membersLoading,
    addMembers,
    removeMember,
    updateRole,
  } = useMembers(ALBUM_MEMBERS_CONFIG, albumId);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [viewerIndex, setViewerIndex] = useState(0);
  const [membersOpen, setMembersOpen] = useState(false);
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [downloading, setDownloading] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [saveConfirmOpen, setSaveConfirmOpen] = useState(false);
  const [pendingSaveIds, setPendingSaveIds] = useState<Set<string> | null>(null);

  const [name, setName] = useState<string>("Album");
  const [isPublic, setIsPublic] = useState(false);

  // Fetch album details on mount
  useEffect(() => {
    async function fetchAlbum() {
      const { createClient } = await import("@/lib/supabase/client");
      const supabase = createClient();
      const { data } = await supabase
        .from("albums")
        .select("name, is_public")
        .eq("id", albumId)
        .single();
      if (data) {
        setName(data.name);
        setIsPublic(data.is_public);
      }
    }
    fetchAlbum();
  }, [albumId]);

  async function togglePublic() {
    const { createClient } = await import("@/lib/supabase/client");
    const supabase = createClient();
    const newVal = !isPublic;
    const { error } = await supabase
      .from("albums")
      .update({ is_public: newVal })
      .eq("id", albumId);
    if (!error) setIsPublic(newVal);
  }

  const toggleSelect = useCallback((id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const promptSave = useCallback((photoIds?: Set<string>) => {
    setPendingSaveIds(photoIds ?? null);
    setSaveConfirmOpen(true);
  }, []);

  const handleSavePhotos = useCallback(async () => {
    const toSave = pendingSaveIds
      ? photos.filter((p) => pendingSaveIds.has(p.id))
      : photos;
    if (toSave.length === 0) return;

    setSaveConfirmOpen(false);
    setDownloading(true);
    setDownloadProgress(0);

    try {
      const items = toSave.map((p, i) => ({
        url: p.file_url,
        name: p.caption || `photo-${i + 1}.jpg`,
      }));
      await savePhotos(items, setDownloadProgress);
    } catch (err) {
      console.error("Save failed:", err);
    } finally {
      setDownloading(false);
      setDownloadProgress(0);
      setSelectionMode(false);
      setSelectedIds(new Set());
      setPendingSaveIds(null);
    }
  }, [photos, pendingSaveIds]);

  function handleUploadClick() {
    fileInputRef.current?.click();
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    await uploadPhotos(Array.from(files));

    // Reset input so the same files can be selected again
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  function handlePhotoClick(index: number) {
    setViewerIndex(index);
    setViewerOpen(true);
  }

  return (
    <div className="flex flex-col gap-6 pb-20">
      <PageHeader
        title={selectionMode ? `${selectedIds.size} selected` : name}
        backHref={selectionMode ? undefined : "/albums"}
        action={
          selectionMode ? (
            <div className="flex items-center gap-1">
              <Button
                size="icon"
                variant="ghost"
                onClick={() => promptSave(selectedIds)}
                disabled={selectedIds.size === 0 || downloading}
              >
                {downloading ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <Download className="h-5 w-5" />
                )}
                <span className="sr-only">Download selected</span>
              </Button>
              <Button
                size="icon"
                variant="ghost"
                onClick={() => {
                  setSelectionMode(false);
                  setSelectedIds(new Set());
                }}
              >
                <X className="h-5 w-5" />
                <span className="sr-only">Cancel selection</span>
              </Button>
            </div>
          ) : (
            <div className="flex items-center gap-1">
              {isOwner && (
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={togglePublic}
                  title={isPublic ? "Make private" : "Make public"}
                >
                  <Globe className={`h-5 w-5 ${isPublic ? "text-primary" : ""}`} />
                  <span className="sr-only">{isPublic ? "Public" : "Private"}</span>
                </Button>
              )}
              {photos.length > 0 && (
                <>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => promptSave()}
                    disabled={downloading}
                    title="Download all"
                  >
                    {downloading ? (
                      <Loader2 className="h-5 w-5 animate-spin" />
                    ) : (
                      <Download className="h-5 w-5" />
                    )}
                    <span className="sr-only">Download all</span>
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => setSelectionMode(true)}
                    title="Select photos"
                  >
                    <CheckSquare className="h-5 w-5" />
                    <span className="sr-only">Select photos</span>
                  </Button>
                </>
              )}
              <Button
                size="icon"
                variant="ghost"
                onClick={() => setMembersOpen(true)}
              >
                <Users className="h-5 w-5" />
                <span className="sr-only">Members</span>
              </Button>
              <Button
                size="icon"
                variant="ghost"
                onClick={handleUploadClick}
                disabled={uploading}
              >
                {uploading ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : (
                  <Plus className="h-5 w-5" />
                )}
                <span className="sr-only">Upload Photos</span>
              </Button>
            </div>
          )
        }
      />

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={handleFileChange}
      />

      {uploading && (
        <div className="flex flex-col gap-2 px-4">
          <div className="text-muted-foreground text-sm">
            Uploading photos... {uploadProgress}%
          </div>
          <Progress value={uploadProgress} className="h-2" />
        </div>
      )}

      {downloading && (
        <div className="flex flex-col gap-2 px-4">
          <div className="text-muted-foreground text-sm">
            Preparing download... {downloadProgress}%
          </div>
          <Progress value={downloadProgress} className="h-2" />
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-3 gap-1 px-4 sm:grid-cols-4 md:grid-cols-5">
          {Array.from({ length: 12 }).map((_, i) => (
            <Skeleton key={i} className="aspect-square rounded-sm" />
          ))}
        </div>
      ) : photos.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-4 px-4 py-16 text-center">
          <div className="text-muted-foreground text-sm">
            No photos yet. Tap the + button to add some!
          </div>
          <Button onClick={handleUploadClick}>
            <Plus className="mr-2 h-4 w-4" />
            Upload Photos
          </Button>
        </div>
      ) : (
        <div className="px-4">
          <PhotoGrid
            photos={photos}
            onPhotoClick={handlePhotoClick}
            selectionMode={selectionMode}
            selectedIds={selectedIds}
            onToggleSelect={toggleSelect}
          />
        </div>
      )}

      {photos.length > 0 && (
        <PhotoViewer
          photos={photos}
          initialIndex={viewerIndex}
          open={viewerOpen}
          onOpenChange={setViewerOpen}
          onDelete={async (photo) => {
            await deletePhoto(photo);
          }}
          onSetCover={async (photo) => {
            await setCoverPhoto(photo.thumbnail_url);
          }}
        />
      )}

      {/* Save photos confirmation */}
      <Dialog open={saveConfirmOpen} onOpenChange={setSaveConfirmOpen}>
        <DialogContent className="max-w-xs">
          <DialogHeader>
            <DialogTitle>Save Photos</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Save {pendingSaveIds ? pendingSaveIds.size : photos.length}{" "}
            {(pendingSaveIds ? pendingSaveIds.size : photos.length) === 1
              ? "photo"
              : "photos"}{" "}
            to your device?
          </p>
          <div className="flex gap-2 pt-2">
            <Button
              variant="outline"
              className="flex-1"
              onClick={() => setSaveConfirmOpen(false)}
            >
              Cancel
            </Button>
            <Button className="flex-1" onClick={handleSavePhotos}>
              <Download className="mr-2 h-4 w-4" />
              Save
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <MembersDialog
        open={membersOpen}
        onOpenChange={setMembersOpen}
        members={members}
        currentUserId={currentUserId}
        isOwner={isOwner}
        loading={membersLoading}
        onAddMembers={addMembers}
        onRemoveMember={removeMember}
        onUpdateRole={updateRole}
        availableRoles={ALBUM_MEMBERS_CONFIG.allRoles}
      />
    </div>
  );
}
