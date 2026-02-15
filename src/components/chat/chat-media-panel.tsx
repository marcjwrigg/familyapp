"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, FileText, Loader2, X } from "lucide-react";
import { downloadUrl, downloadAsZip } from "@/lib/utils/download";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import { VisuallyHidden } from "@radix-ui/react-visually-hidden";
import type { Message } from "@/lib/supabase/types";

interface ChatMediaPanelProps {
  chatId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function extractStoragePath(url: string): string {
  const marker = "/object/public/chat-attachments/";
  const idx = url.indexOf(marker);
  if (idx !== -1) return url.substring(idx + marker.length);
  return url;
}

function getFileName(content: string | null): string {
  if (!content) return "file";
  const parts = content.split("/");
  return parts[parts.length - 1] || "file";
}

function formatDate(dateString: string): string {
  return new Date(dateString).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

type MediaItem = Message & { signedUrl?: string };

export function ChatMediaPanel({
  chatId,
  open,
  onOpenChange,
}: ChatMediaPanelProps) {
  const [photos, setPhotos] = useState<MediaItem[]>([]);
  const [files, setFiles] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [viewerUrl, setViewerUrl] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  const fetchMedia = useCallback(async () => {
    setLoading(true);
    const supabase = createClient();

    const { data, error } = await supabase
      .from("messages")
      .select("*")
      .eq("chat_id", chatId)
      .in("type", ["image", "file"])
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Failed to fetch media:", error.message);
      setLoading(false);
      return;
    }

    const messages = (data ?? []) as Message[];
    const photoMessages: MediaItem[] = [];
    const fileMessages: MediaItem[] = [];

    // Generate signed URLs
    for (const msg of messages) {
      if (!msg.content) continue;
      const path = extractStoragePath(msg.content);
      const { data: urlData } = await supabase.storage
        .from("chat-attachments")
        .createSignedUrl(path, 3600);

      const item: MediaItem = { ...msg, signedUrl: urlData?.signedUrl ?? undefined };

      if (msg.type === "image") {
        photoMessages.push(item);
      } else {
        fileMessages.push(item);
      }
    }

    setPhotos(photoMessages);
    setFiles(fileMessages);
    setLoading(false);
  }, [chatId]);

  useEffect(() => {
    if (open) fetchMedia();
  }, [open, fetchMedia]);

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="right" className="overflow-y-auto">
          <SheetHeader>
            <SheetTitle>Media & Files</SheetTitle>
          </SheetHeader>

          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : photos.length === 0 && files.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No photos or files shared yet.
            </p>
          ) : (
            <div className="flex flex-col gap-6 px-4 pb-4">
              {/* Photos */}
              {photos.length > 0 && (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                      Photos ({photos.length})
                    </h4>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 text-xs"
                      disabled={downloading}
                      onClick={async () => {
                        const items = photos
                          .filter((p) => p.signedUrl)
                          .map((p, i) => ({
                            url: p.signedUrl!,
                            name: `photo-${i + 1}.jpg`,
                          }));
                        if (items.length === 0) return;
                        setDownloading(true);
                        try {
                          await downloadAsZip(items, "chat-photos.zip");
                        } finally {
                          setDownloading(false);
                        }
                      }}
                    >
                      {downloading ? (
                        <Loader2 className="h-3 w-3 animate-spin mr-1" />
                      ) : (
                        <Download className="h-3 w-3 mr-1" />
                      )}
                      Download all
                    </Button>
                  </div>
                  <div className="grid grid-cols-3 gap-1">
                    {photos.map((photo) => (
                      <button
                        key={photo.id}
                        type="button"
                        className="aspect-square overflow-hidden rounded-md bg-muted"
                        onClick={() =>
                          photo.signedUrl && setViewerUrl(photo.signedUrl)
                        }
                      >
                        {photo.signedUrl ? (
                          <img
                            src={photo.signedUrl}
                            alt="Shared photo"
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center">
                            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                          </div>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Files */}
              {files.length > 0 && (
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                      Files ({files.length})
                    </h4>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 text-xs"
                      disabled={downloading}
                      onClick={async () => {
                        const items = files
                          .filter((f) => f.signedUrl)
                          .map((f) => ({
                            url: f.signedUrl!,
                            name: getFileName(f.content),
                          }));
                        if (items.length === 0) return;
                        setDownloading(true);
                        try {
                          await downloadAsZip(items, "chat-files.zip");
                        } finally {
                          setDownloading(false);
                        }
                      }}
                    >
                      {downloading ? (
                        <Loader2 className="h-3 w-3 animate-spin mr-1" />
                      ) : (
                        <Download className="h-3 w-3 mr-1" />
                      )}
                      Download all
                    </Button>
                  </div>
                  <div className="flex flex-col gap-1">
                    {files.map((file) => {
                      const name = getFileName(file.content);
                      return (
                        <div
                          key={file.id}
                          className="flex items-center gap-3 rounded-lg px-3 py-2 text-left hover:bg-accent transition-colors"
                        >
                          <FileText className="h-4 w-4 flex-shrink-0 text-muted-foreground" />
                          <div className="min-w-0 flex-1">
                            <p className="text-sm truncate">{name}</p>
                            <p className="text-xs text-muted-foreground">
                              {formatDate(file.created_at)}
                            </p>
                          </div>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            className="flex-shrink-0"
                            onClick={() => {
                              if (file.signedUrl) downloadUrl(file.signedUrl, name);
                            }}
                          >
                            <Download className="h-4 w-4 text-muted-foreground" />
                          </Button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </SheetContent>
      </Sheet>

      {/* Fullscreen image viewer */}
      {viewerUrl && (
        <Dialog open={true} onOpenChange={() => setViewerUrl(null)}>
          <DialogContent
            className="flex h-dvh max-h-dvh w-screen max-w-none flex-col gap-0 border-none bg-black p-0 sm:rounded-none [&>button]:hidden"
            onPointerDownOutside={(e) => e.preventDefault()}
            onInteractOutside={(e) => e.preventDefault()}
          >
            <VisuallyHidden>
              <DialogTitle>Photo Viewer</DialogTitle>
            </VisuallyHidden>

            <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-end p-4">
              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-white hover:bg-white/20"
                  onClick={() => downloadUrl(viewerUrl, "photo")}
                >
                  <Download className="h-5 w-5" />
                  <span className="sr-only">Download</span>
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-white hover:bg-white/20"
                  onClick={() => setViewerUrl(null)}
                >
                  <X className="h-5 w-5" />
                  <span className="sr-only">Close</span>
                </Button>
              </div>
            </div>

            <div className="flex flex-1 items-center justify-center">
              <img
                src={viewerUrl}
                alt="Shared photo"
                className="max-h-full max-w-full object-contain"
              />
            </div>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
