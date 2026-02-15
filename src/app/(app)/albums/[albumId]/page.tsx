"use client";

import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { Plus, Loader2, Users, Globe } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared/page-header";
import { PhotoGrid } from "@/components/albums/photo-grid";
import { PhotoViewer } from "@/components/albums/photo-viewer";
import { MembersDialog } from "@/components/shared/members-dialog";
import { useAlbumPhotos } from "@/lib/hooks/use-album";
import { useMembers, ALBUM_MEMBERS_CONFIG } from "@/lib/hooks/use-members";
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
        title={name}
        backHref="/albums"
        action={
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
          <PhotoGrid photos={photos} onPhotoClick={handlePhotoClick} />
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
