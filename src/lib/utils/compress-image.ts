import imageCompression from "browser-image-compression";

export async function compressImage(
  file: File,
  options?: { maxWidth?: number; quality?: number }
): Promise<File> {
  const { maxWidth = 1920, quality = 0.8 } = options ?? {};

  return imageCompression(file, {
    maxWidthOrHeight: maxWidth,
    initialQuality: quality,
    useWebWorker: true,
    fileType: file.type === "image/png" ? "image/png" : "image/webp",
  });
}

export async function createThumbnail(file: File): Promise<File> {
  return imageCompression(file, {
    maxWidthOrHeight: 400,
    initialQuality: 0.6,
    useWebWorker: true,
    fileType: "image/webp",
  });
}
