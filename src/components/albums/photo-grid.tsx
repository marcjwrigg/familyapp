import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import type { AlbumPhoto } from "@/lib/supabase/types";

interface PhotoGridProps {
  photos: AlbumPhoto[];
  onPhotoClick: (index: number) => void;
  selectionMode?: boolean;
  selectedIds?: Set<string>;
  onToggleSelect?: (id: string) => void;
}

export function PhotoGrid({
  photos,
  onPhotoClick,
  selectionMode = false,
  selectedIds,
  onToggleSelect,
}: PhotoGridProps) {
  return (
    <div className="grid grid-cols-3 gap-1 sm:grid-cols-4 md:grid-cols-5">
      {photos.map((photo, index) => {
        const isSelected = selectionMode && selectedIds?.has(photo.id);

        return (
          <button
            key={photo.id}
            type="button"
            className={cn(
              "relative aspect-square overflow-hidden rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
              isSelected && "ring-2 ring-primary ring-offset-1",
            )}
            onClick={() => {
              if (selectionMode && onToggleSelect) {
                onToggleSelect(photo.id);
              } else {
                onPhotoClick(index);
              }
            }}
          >
            <img
              src={photo.thumbnail_url}
              alt={photo.caption || "Photo"}
              className={cn(
                "h-full w-full object-cover transition-opacity hover:opacity-90",
                isSelected && "opacity-75",
              )}
              loading="lazy"
            />
            {selectionMode && (
              <div
                className={cn(
                  "absolute top-1 right-1 h-5 w-5 rounded-full border-2 flex items-center justify-center",
                  isSelected
                    ? "bg-primary border-primary"
                    : "bg-black/30 border-white/70",
                )}
              >
                {isSelected && <Check className="h-3 w-3 text-primary-foreground" />}
              </div>
            )}
          </button>
        );
      })}
    </div>
  );
}
