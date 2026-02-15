"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { compressImage, createThumbnail } from "@/lib/utils/compress-image";
import type { Album, AlbumPhoto } from "@/lib/supabase/types";

export function useAlbums() {
  const [albums, setAlbums] = useState<
    (Album & { photo_count?: number })[]
  >([]);
  const [loading, setLoading] = useState(true);
  const supabase = createClient();

  useEffect(() => {
    async function fetchAlbums() {
      setLoading(true);

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setLoading(false);
        return;
      }

      // Fetch albums the user is a member of
      const { data: memberData, error: memberError } = await supabase
        .from("album_members")
        .select(
          `
          album:albums (
            id,
            name,
            description,
            cover_photo_url,
            is_public,
            created_by,
            created_at,
            updated_at
          )
        `
        )
        .eq("user_id", user.id);

      if (memberError) {
        console.error("Error fetching albums:", memberError);
        setLoading(false);
        return;
      }

      const memberAlbums = (memberData ?? [])
        .map((row: any) => row.album)
        .filter(Boolean) as Album[];

      // Fetch public albums
      const { data: publicData } = await supabase
        .from("albums")
        .select("id, name, description, cover_photo_url, is_public, created_by, created_at, updated_at")
        .eq("is_public", true);

      const publicAlbums = (publicData ?? []) as Album[];

      // Merge and deduplicate
      const seenIds = new Set(memberAlbums.map((a) => a.id));
      const albumsList = [
        ...memberAlbums,
        ...publicAlbums.filter((a) => !seenIds.has(a.id)),
      ];

      // Fetch photo counts for each album
      const albumIds = albumsList.map((a) => a.id);

      if (albumIds.length > 0) {
        const { data: countData } = await supabase
          .from("album_photos")
          .select("album_id")
          .in("album_id", albumIds);

        const counts: Record<string, number> = {};
        (countData ?? []).forEach((row: any) => {
          counts[row.album_id] = (counts[row.album_id] || 0) + 1;
        });

        const albumsWithCounts = albumsList.map((album) => ({
          ...album,
          photo_count: counts[album.id] || 0,
        }));

        // Generate signed URLs for cover photos
        const coverPaths = albumsWithCounts
          .map((a) => a.cover_photo_url)
          .filter(Boolean) as string[];

        if (coverPaths.length > 0) {
          const paths = coverPaths.map((p) => extractStoragePath(p));
          const { data: signedData } = await supabase.storage
            .from("album-photos")
            .createSignedUrls(paths, 3600);

          if (signedData) {
            const urlMap: Record<string, string> = {};
            signedData.forEach((item, i) => {
              if (item.signedUrl) urlMap[coverPaths[i]] = item.signedUrl;
            });

            for (const album of albumsWithCounts) {
              if (album.cover_photo_url && urlMap[album.cover_photo_url]) {
                album.cover_photo_url = urlMap[album.cover_photo_url];
              }
            }
          }
        }

        setAlbums(albumsWithCounts);
      } else {
        setAlbums([]);
      }

      setLoading(false);
    }

    fetchAlbums();
  }, [supabase]);

  return { albums, loading };
}

export function useAlbumPhotos(albumId: string) {
  const [photos, setPhotos] = useState<AlbumPhoto[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const supabase = createClient();

  const fetchPhotos = useCallback(async () => {
    setLoading(true);

    const { data, error } = await supabase
      .from("album_photos")
      .select("*")
      .eq("album_id", albumId)
      .order("taken_at", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Error fetching photos:", error);
      setLoading(false);
      return;
    }

    const photos = (data ?? []) as AlbumPhoto[];

    // Generate signed URLs for all photos (private bucket)
    if (photos.length > 0) {
      const filePaths = photos.map((p) => extractStoragePath(p.file_url));
      const thumbPaths = photos.map((p) => extractStoragePath(p.thumbnail_url));

      const [fileUrls, thumbUrls] = await Promise.all([
        supabase.storage.from("album-photos").createSignedUrls(filePaths, 3600),
        supabase.storage.from("album-photos").createSignedUrls(thumbPaths, 3600),
      ]);

      for (let i = 0; i < photos.length; i++) {
        if (fileUrls.data?.[i]?.signedUrl) {
          photos[i] = { ...photos[i], file_url: fileUrls.data[i].signedUrl };
        }
        if (thumbUrls.data?.[i]?.signedUrl) {
          photos[i] = { ...photos[i], thumbnail_url: thumbUrls.data[i].signedUrl };
        }
      }
    }

    setPhotos(photos);
    setLoading(false);
  }, [albumId, supabase]);

  useEffect(() => {
    if (albumId) {
      fetchPhotos();
    }
  }, [albumId, fetchPhotos]);

  const uploadPhoto = useCallback(
    async (file: File) => {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        throw new Error("Not authenticated");
      }

      const timestamp = Date.now();
      const fileExt = file.name.split(".").pop() || "jpg";
      const basePath = `${user.id}/${albumId}/${timestamp}`;

      // Compress the image
      const compressed = await compressImage(file);

      // Create thumbnail
      const thumbnail = await createThumbnail(file);

      // Upload full-size image
      const fullPath = `${basePath}/full.${fileExt}`;
      const { error: uploadError } = await supabase.storage
        .from("album-photos")
        .upload(fullPath, compressed, {
          contentType: compressed.type || `image/${fileExt}`,
          upsert: false,
        });

      if (uploadError) {
        throw new Error(`Upload failed: ${uploadError.message}`);
      }

      // Upload thumbnail
      const thumbPath = `${basePath}/thumb.${fileExt}`;
      const { error: thumbError } = await supabase.storage
        .from("album-photos")
        .upload(thumbPath, thumbnail, {
          contentType: thumbnail.type || `image/${fileExt}`,
          upsert: false,
        });

      if (thumbError) {
        throw new Error(`Thumbnail upload failed: ${thumbError.message}`);
      }

      // Get image dimensions
      const dimensions = await getImageDimensions(file);

      // Insert record into album_photos (store storage paths, not public URLs)
      const { data: photo, error: insertError } = await supabase
        .from("album_photos")
        .insert({
          album_id: albumId,
          uploaded_by: user.id,
          file_url: fullPath,
          thumbnail_url: thumbPath,
          caption: null,
          width: dimensions.width,
          height: dimensions.height,
          taken_at: null,
        })
        .select()
        .single();

      if (insertError) {
        throw new Error(`Insert failed: ${insertError.message}`);
      }

      return photo as AlbumPhoto;
    },
    [albumId, supabase]
  );

  const uploadPhotos = useCallback(
    async (files: File[]) => {
      setUploading(true);
      setUploadProgress(0);

      const uploaded: AlbumPhoto[] = [];

      for (let i = 0; i < files.length; i++) {
        try {
          const photo = await uploadPhoto(files[i]);
          uploaded.push(photo);
        } catch (err) {
          console.error(`Failed to upload ${files[i].name}:`, err);
        }
        setUploadProgress(Math.round(((i + 1) / files.length) * 100));
      }

      // Refresh photos list
      await fetchPhotos();

      setUploading(false);
      setUploadProgress(0);

      return uploaded;
    },
    [uploadPhoto, fetchPhotos]
  );

  const setCoverPhoto = useCallback(
    async (photoThumbnailUrl: string) => {
      // Store the storage path (not the signed URL) as the cover
      const path = extractStoragePath(photoThumbnailUrl);
      // Check if it's a signed URL (contains /sign/) and extract the path
      const signedMarker = "/object/sign/album-photos/";
      const signedIdx = path.indexOf(signedMarker);
      const storagePath = signedIdx !== -1 ? path.substring(signedIdx + signedMarker.length).split("?")[0] : path;

      const { error } = await supabase
        .from("albums")
        .update({ cover_photo_url: storagePath })
        .eq("id", albumId);

      if (error) throw error;
    },
    [albumId, supabase],
  );

  const deletePhoto = useCallback(
    async (photo: AlbumPhoto) => {
      // Extract storage paths from signed URLs
      const fullPath = extractStoragePath(photo.file_url).split("?")[0];
      const thumbPath = extractStoragePath(photo.thumbnail_url).split("?")[0];

      // Also handle signed URL paths
      const cleanPath = (p: string) => {
        const signedMarker = "/object/sign/album-photos/";
        const idx = p.indexOf(signedMarker);
        return idx !== -1 ? p.substring(idx + signedMarker.length).split("?")[0] : p;
      };

      // Delete files from storage (best effort)
      await supabase.storage
        .from("album-photos")
        .remove([cleanPath(fullPath), cleanPath(thumbPath)]);

      // Delete the database record
      const { error } = await supabase
        .from("album_photos")
        .delete()
        .eq("id", photo.id);

      if (error) throw error;

      // Remove from local state
      setPhotos((prev) => prev.filter((p) => p.id !== photo.id));
    },
    [supabase]
  );

  return { photos, loading, uploading, uploadProgress, uploadPhoto, uploadPhotos, setCoverPhoto, deletePhoto };
}

function extractStoragePath(url: string): string {
  // Handle both full public URLs and plain storage paths
  const marker = "/object/public/album-photos/";
  const idx = url.indexOf(marker);
  if (idx !== -1) return url.substring(idx + marker.length);
  return url;
}

function getImageDimensions(
  file: File
): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      resolve({ width: img.naturalWidth, height: img.naturalHeight });
      URL.revokeObjectURL(img.src);
    };
    img.onerror = () => {
      reject(new Error("Failed to load image"));
      URL.revokeObjectURL(img.src);
    };
    img.src = URL.createObjectURL(file);
  });
}
