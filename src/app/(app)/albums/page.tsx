"use client";

import Link from "next/link";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/shared/page-header";
import { AlbumCard } from "@/components/albums/album-card";
import { useAlbums } from "@/lib/hooks/use-album";
import { Skeleton } from "@/components/ui/skeleton";

export default function AlbumsPage() {
  const { albums, loading } = useAlbums();

  return (
    <div className="flex flex-col gap-6 pb-20">
      <PageHeader
        title="Albums"
        action={
          <Button asChild size="icon" variant="ghost">
            <Link href="/albums/new">
              <Plus className="h-5 w-5" />
              <span className="sr-only">New Album</span>
            </Link>
          </Button>
        }
      />

      {loading ? (
        <div className="grid grid-cols-2 gap-3 px-4 sm:grid-cols-3 sm:gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="aspect-square rounded-xl" />
          ))}
        </div>
      ) : albums.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-4 px-4 py-16 text-center">
          <div className="text-muted-foreground text-sm">
            No albums yet. Create one to start sharing photos!
          </div>
          <Button asChild>
            <Link href="/albums/new">
              <Plus className="mr-2 h-4 w-4" />
              Create Album
            </Link>
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 px-4 sm:grid-cols-3 sm:gap-4">
          {albums.map((album) => (
            <Link key={album.id} href={`/albums/${album.id}`}>
              <AlbumCard album={album} />
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
