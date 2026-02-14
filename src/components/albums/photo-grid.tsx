import type { AlbumPhoto } from "@/lib/supabase/types";

interface PhotoGridProps {
  photos: AlbumPhoto[];
  onPhotoClick: (index: number) => void;
}

export function PhotoGrid({ photos, onPhotoClick }: PhotoGridProps) {
  return (
    <div className="grid grid-cols-3 gap-1 sm:grid-cols-4 md:grid-cols-5">
      {photos.map((photo, index) => (
        <button
          key={photo.id}
          type="button"
          className="relative aspect-square overflow-hidden rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          onClick={() => onPhotoClick(index)}
        >
          <img
            src={photo.thumbnail_url}
            alt={photo.caption || "Photo"}
            className="h-full w-full object-cover transition-opacity hover:opacity-90"
            loading="lazy"
          />
        </button>
      ))}
    </div>
  );
}
