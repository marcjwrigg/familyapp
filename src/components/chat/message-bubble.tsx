"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Download, Loader2, Trash2, X, FileText } from "lucide-react";
import { cn } from "@/lib/utils";
import { UserAvatar } from "@/components/shared/avatar";
import { formatMessageTime } from "@/lib/utils/dates";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import { VisuallyHidden } from "@radix-ui/react-visually-hidden";
import type { MessageWithSender } from "@/lib/supabase/types";

interface MessageBubbleProps {
  message: MessageWithSender;
  isOwn: boolean;
  showSenderName?: boolean;
  onDelete?: (id: string) => Promise<void>;
}

function extractStoragePath(url: string): string {
  const marker = "/object/public/chat-attachments/";
  const idx = url.indexOf(marker);
  if (idx !== -1) return url.substring(idx + marker.length);
  return url;
}

function useSignedUrl(storagePath: string | null, bucket: string) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!storagePath) return;

    const supabase = createClient();
    const path = extractStoragePath(storagePath);

    supabase.storage
      .from(bucket)
      .createSignedUrl(path, 3600)
      .then(({ data }) => {
        if (data?.signedUrl) setUrl(data.signedUrl);
      });
  }, [storagePath, bucket]);

  return url;
}

function getFileName(content: string | null): string {
  if (!content) return "file";
  const parts = content.split("/");
  const last = parts[parts.length - 1];
  // Strip timestamp prefix like "1234567890.pdf"
  const dotIdx = last.indexOf(".");
  if (dotIdx > 0) return last;
  return last || "file";
}

function downloadUrl(url: string, filename: string) {
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  a.click();
}

export function MessageBubble({
  message,
  isOwn,
  showSenderName = false,
  onDelete,
}: MessageBubbleProps) {
  const isMedia = message.type === "image" || message.type === "file";
  const signedUrl = useSignedUrl(
    isMedia ? message.content : null,
    "chat-attachments",
  );
  const [viewerOpen, setViewerOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isLongPress = useRef(false);

  const fileName = getFileName(message.content);

  const handlePointerDown = useCallback(() => {
    if (!isOwn || !onDelete) return;
    isLongPress.current = false;
    longPressTimer.current = setTimeout(() => {
      isLongPress.current = true;
      navigator.vibrate?.(50);
      setDeleteConfirmOpen(true);
    }, 500);
  }, [isOwn, onDelete]);

  const handlePointerUp = useCallback(() => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  }, []);

  const handlePointerLeave = useCallback(() => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  }, []);

  const handleDelete = async () => {
    if (!onDelete) return;
    setDeleting(true);
    try {
      await onDelete(message.id);
      setDeleteConfirmOpen(false);
    } catch {
      console.error("Failed to delete message");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
      <div
        className={cn(
          "flex gap-2 py-0.5 max-w-[85%] select-none",
          isOwn ? "ml-auto flex-row-reverse" : "mr-auto",
        )}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerLeave}
        onContextMenu={isOwn ? (e) => e.preventDefault() : undefined}
      >
        {/* Avatar for other's messages */}
        {!isOwn && (
          <div className="flex-shrink-0 self-end">
            <UserAvatar
              src={message.sender.avatar_url}
              name={message.sender.display_name}
              size="sm"
            />
          </div>
        )}

        <div
          className={cn(
            "flex flex-col",
            isOwn ? "items-end" : "items-start",
          )}
        >
          {/* Sender name (in group chats, for others' messages) */}
          {showSenderName && !isOwn && (
            <span className="text-xs font-medium text-muted-foreground ml-1 mb-0.5">
              {message.sender.display_name}
            </span>
          )}

          {/* Message bubble */}
          <div
            className={cn(
              "rounded-2xl px-3 py-2 max-w-full break-words",
              isOwn
                ? "bg-primary text-primary-foreground rounded-br-md"
                : "bg-muted text-foreground rounded-bl-md",
            )}
          >
            {/* Image message */}
            {message.type === "image" && (
              <button
                type="button"
                className="overflow-hidden rounded-lg block"
                onClick={() => signedUrl && setViewerOpen(true)}
              >
                {signedUrl ? (
                  <img
                    src={signedUrl}
                    alt="Shared image"
                    className="object-cover rounded-lg w-full h-auto max-h-64 cursor-pointer"
                  />
                ) : (
                  <div className="w-full h-40 bg-muted/40 rounded-lg flex items-center justify-center min-w-48">
                    <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                  </div>
                )}
              </button>
            )}

            {/* File message */}
            {message.type === "file" && (
              <button
                type="button"
                onClick={() => {
                  if (!signedUrl) return;
                  // For PDFs and images, open in viewer/new tab
                  const ext = fileName.split(".").pop()?.toLowerCase();
                  if (
                    ext === "pdf" ||
                    ["jpg", "jpeg", "png", "gif", "webp"].includes(ext ?? "")
                  ) {
                    window.open(signedUrl, "_blank");
                  } else {
                    downloadUrl(signedUrl, fileName);
                  }
                }}
                className={cn(
                  "flex items-center gap-2 py-1",
                  isOwn
                    ? "text-primary-foreground/90 hover:text-primary-foreground"
                    : "text-foreground/80 hover:text-foreground",
                  !signedUrl && "opacity-50",
                )}
                disabled={!signedUrl}
              >
                {signedUrl ? (
                  <FileText className="h-4 w-4 flex-shrink-0" />
                ) : (
                  <Loader2 className="h-4 w-4 flex-shrink-0 animate-spin" />
                )}
                <span className="text-sm truncate">{fileName}</span>
              </button>
            )}

            {/* Text message */}
            {message.type === "text" && (
              <p className="text-sm whitespace-pre-wrap">{message.content}</p>
            )}

            {/* System message */}
            {message.type === "system" && (
              <p className="text-xs italic text-muted-foreground">
                {message.content}
              </p>
            )}
          </div>

          {/* Timestamp */}
          <span
            className={cn(
              "text-[10px] text-muted-foreground mt-0.5 px-1",
              isOwn ? "text-right" : "text-left",
            )}
          >
            {formatMessageTime(message.created_at)}
          </span>
        </div>
      </div>

      {/* Delete confirmation dialog */}
      {isOwn && (
        <Dialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
          <DialogContent className="max-w-xs">
            <div className="flex flex-col items-center gap-4 py-2">
              <Trash2 className="h-8 w-8 text-destructive" />
              <p className="text-sm text-center">Delete this message?</p>
              <div className="flex gap-2 w-full">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => setDeleteConfirmOpen(false)}
                >
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  className="flex-1"
                  onClick={handleDelete}
                  disabled={deleting}
                >
                  {deleting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    "Delete"
                  )}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}

      {/* Fullscreen image viewer */}
      {message.type === "image" && signedUrl && (
        <Dialog open={viewerOpen} onOpenChange={setViewerOpen}>
          <DialogContent
            className="flex h-dvh max-h-dvh w-screen max-w-none flex-col gap-0 border-none bg-black p-0 sm:rounded-none [&>button]:hidden"
            onPointerDownOutside={(e) => e.preventDefault()}
            onInteractOutside={(e) => e.preventDefault()}
          >
            <VisuallyHidden>
              <DialogTitle>Image Viewer</DialogTitle>
            </VisuallyHidden>

            {/* Top bar */}
            <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-between p-4">
              <span className="text-sm text-white/80">
                {message.sender.display_name}
              </span>
              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-white hover:bg-white/20"
                  onClick={() => downloadUrl(signedUrl, fileName)}
                >
                  <Download className="h-5 w-5" />
                  <span className="sr-only">Download</span>
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-white hover:bg-white/20"
                  onClick={() => setViewerOpen(false)}
                >
                  <X className="h-5 w-5" />
                  <span className="sr-only">Close</span>
                </Button>
              </div>
            </div>

            {/* Image */}
            <div className="flex flex-1 items-center justify-center">
              <img
                src={signedUrl}
                alt="Shared image"
                className="max-h-full max-w-full object-contain"
              />
            </div>
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
