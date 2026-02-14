import { Globe, ImageIcon } from "lucide-react";
import type { Album } from "@/lib/supabase/types";

interface AlbumCardProps {
  album: Album & { photo_count?: number };
}

export function AlbumCard({ album }: AlbumCardProps) {
  return (
    <div className="group relative aspect-square overflow-hidden rounded-xl">
      {album.cover_photo_url ? (
        <img
          src={album.cover_photo_url}
          alt={album.name}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          loading="lazy"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-blue-100 to-purple-100 dark:from-blue-950 dark:to-purple-950">
          <ImageIcon className="text-muted-foreground h-10 w-10" />
        </div>
      )}

      {/* Overlay gradient */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />

      {/* Public badge */}
      {album.is_public && (
        <div className="absolute top-2 right-2 rounded-full bg-black/40 p-1">
          <Globe className="h-3.5 w-3.5 text-white" />
        </div>
      )}

      {/* Album info */}
      <div className="absolute inset-x-0 bottom-0 flex flex-col gap-1 p-3">
        <h3 className="truncate text-sm font-semibold text-white">
          {album.name}
        </h3>

        {typeof album.photo_count === "number" && (
          <span className="text-xs text-white/80">
            {album.photo_count} {album.photo_count === 1 ? "photo" : "photos"}
          </span>
        )}
      </div>
    </div>
  );
}
