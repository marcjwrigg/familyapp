"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Download, X, ImageIcon, Check, Trash2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { VisuallyHidden } from "@radix-ui/react-visually-hidden";
import { downloadFile } from "@/lib/utils/download";
import type { AlbumPhoto } from "@/lib/supabase/types";

interface PhotoViewerProps {
  photos: AlbumPhoto[];
  initialIndex: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSetCover?: (photo: AlbumPhoto) => Promise<void>;
  onDelete?: (photo: AlbumPhoto) => Promise<void>;
}

export function PhotoViewer({
  photos,
  initialIndex,
  open,
  onOpenChange,
  onSetCover,
  onDelete,
}: PhotoViewerProps) {
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [coverSet, setCoverSet] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const touchEndX = useRef<number | null>(null);

  // Sync currentIndex when initialIndex changes or dialog opens
  useEffect(() => {
    if (open) {
      setCurrentIndex(initialIndex);
      setCoverSet(false);
    }
  }, [initialIndex, open]);

  // Reset coverSet indicator when changing photos
  useEffect(() => {
    setCoverSet(false);
  }, [currentIndex]);

  const currentPhoto = photos[currentIndex];
  const hasPrev = currentIndex > 0;
  const hasNext = currentIndex < photos.length - 1;

  const goToPrev = useCallback(() => {
    if (hasPrev) {
      setCurrentIndex((i) => i - 1);
    }
  }, [hasPrev]);

  const goToNext = useCallback(() => {
    if (hasNext) {
      setCurrentIndex((i) => i + 1);
    }
  }, [hasNext]);

  // Keyboard navigation
  useEffect(() => {
    if (!open) return;

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        goToPrev();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        goToNext();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, goToPrev, goToNext]);

  // Touch/swipe handlers
  function handleTouchStart(e: React.TouchEvent) {
    touchStartX.current = e.touches[0].clientX;
    touchEndX.current = null;
  }

  function handleTouchMove(e: React.TouchEvent) {
    touchEndX.current = e.touches[0].clientX;
    // Prevent dialog from interpreting horizontal swipes as dismiss
    if (touchStartX.current !== null) {
      const diff = Math.abs(e.touches[0].clientX - touchStartX.current);
      if (diff > 10) {
        e.preventDefault();
        e.stopPropagation();
      }
    }
  }

  function handleTouchEnd() {
    if (touchStartX.current === null || touchEndX.current === null) return;

    const diff = touchStartX.current - touchEndX.current;
    const minSwipeDistance = 50;

    if (Math.abs(diff) >= minSwipeDistance) {
      if (diff > 0) {
        goToNext();
      } else {
        goToPrev();
      }
    }

    touchStartX.current = null;
    touchEndX.current = null;
  }

  if (!currentPhoto) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="flex h-dvh max-h-dvh w-screen max-w-none flex-col gap-0 border-none bg-black p-0 sm:rounded-none [&>button]:hidden"
        onPointerDownOutside={(e) => e.preventDefault()}
        onInteractOutside={(e) => e.preventDefault()}
      >
        <VisuallyHidden>
          <DialogTitle>Photo Viewer</DialogTitle>
        </VisuallyHidden>

        {/* Top bar */}
        <div className="absolute inset-x-0 top-0 z-50 flex items-center justify-between bg-gradient-to-b from-black/60 to-transparent px-4 pb-8 pt-4">
          <span className="text-sm text-white/80">
            {currentIndex + 1} / {photos.length}
          </span>
          <div className="flex items-center gap-1">
            {onDelete && (
              <Button
                variant="ghost"
                size="icon"
                className="text-white hover:bg-white/20"
                disabled={deleting}
                onClick={async () => {
                  if (!currentPhoto) return;
                  setDeleting(true);
                  try {
                    await onDelete(currentPhoto);
                    // Adjust index if we deleted the last photo
                    if (photos.length <= 1) {
                      onOpenChange(false);
                    } else if (currentIndex >= photos.length - 1) {
                      setCurrentIndex(photos.length - 2);
                    }
                  } finally {
                    setDeleting(false);
                  }
                }}
              >
                <Trash2 className="h-5 w-5" />
                <span className="sr-only">Delete photo</span>
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon"
              className="text-white hover:bg-white/20"
              onClick={() => {
                if (!currentPhoto) return;
                downloadFile(currentPhoto.file_url, currentPhoto.caption || `photo-${currentIndex + 1}.jpg`);
              }}
            >
              <Download className="h-5 w-5" />
              <span className="sr-only">Download photo</span>
            </Button>
            {onSetCover && (
              <Button
                variant="ghost"
                size="sm"
                className="text-white hover:bg-white/20 gap-1.5"
                onClick={async () => {
                  if (!currentPhoto) return;
                  await onSetCover(currentPhoto);
                  setCoverSet(true);
                }}
                disabled={coverSet}
              >
                {coverSet ? (
                  <Check className="h-4 w-4" />
                ) : (
                  <ImageIcon className="h-4 w-4" />
                )}
                <span className="text-xs">
                  {coverSet ? "Cover Set" : "Set as Cover"}
                </span>
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon"
              className="text-white hover:bg-white/20"
              onClick={() => onOpenChange(false)}
            >
              <X className="h-5 w-5" />
              <span className="sr-only">Close</span>
            </Button>
          </div>
        </div>

        {/* Photo area */}
        <div
          className="relative flex flex-1 items-center justify-center"
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
        >
          {/* Previous button */}
          {hasPrev && (
            <Button
              variant="ghost"
              size="icon"
              className="absolute left-2 z-10 hidden text-white hover:bg-white/20 sm:flex"
              onClick={goToPrev}
            >
              <ChevronLeft className="h-8 w-8" />
              <span className="sr-only">Previous photo</span>
            </Button>
          )}

          {/* Image */}
          <img
            key={currentPhoto.id}
            src={currentPhoto.file_url}
            alt={currentPhoto.caption || "Photo"}
            className="max-h-full max-w-full object-contain"
          />

          {/* Next button */}
          {hasNext && (
            <Button
              variant="ghost"
              size="icon"
              className="absolute right-2 z-10 hidden text-white hover:bg-white/20 sm:flex"
              onClick={goToNext}
            >
              <ChevronRight className="h-8 w-8" />
              <span className="sr-only">Next photo</span>
            </Button>
          )}
        </div>

        {/* Caption bar */}
        {currentPhoto.caption && (
          <div className="absolute inset-x-0 bottom-0 z-50 bg-gradient-to-t from-black/80 to-transparent px-4 pb-6 pt-12">
            <p className="text-center text-sm text-white">
              {currentPhoto.caption}
            </p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
