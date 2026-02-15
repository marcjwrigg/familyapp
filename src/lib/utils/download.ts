import JSZip from "jszip";

/** Download a single file from a URL by fetching as blob first */
export async function downloadFile(url: string, filename: string) {
  try {
    const response = await fetch(url);
    const blob = await response.blob();
    const blobUrl = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = blobUrl;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(blobUrl);
  } catch {
    // Fallback to direct link
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.click();
  }
}

/**
 * Save multiple photos individually to the device.
 * Each photo is fetched and triggered as a separate download so they
 * land in the device's photo library / Downloads folder as image files.
 */
export async function savePhotos(
  photos: { url: string; name: string }[],
  onProgress?: (percent: number) => void,
) {
  for (let i = 0; i < photos.length; i++) {
    await downloadFile(photos[i].url, photos[i].name);
    onProgress?.(Math.round(((i + 1) / photos.length) * 100));
    // Brief delay between downloads to avoid browser throttling
    if (i < photos.length - 1) {
      await new Promise((r) => setTimeout(r, 400));
    }
  }
}

/** Download multiple files as a zip. For non-photo files (documents, etc). */
export async function downloadAsZip(
  files: { url: string; name: string }[],
  zipName: string,
  onProgress?: (percent: number) => void,
) {
  const zip = new JSZip();

  const nameCount = new Map<string, number>();
  const uniqueNames: string[] = [];
  for (const f of files) {
    const count = nameCount.get(f.name) ?? 0;
    nameCount.set(f.name, count + 1);
    if (count > 0) {
      const ext = f.name.lastIndexOf(".");
      const base = ext > 0 ? f.name.slice(0, ext) : f.name;
      const extStr = ext > 0 ? f.name.slice(ext) : "";
      uniqueNames.push(`${base} (${count})${extStr}`);
    } else {
      uniqueNames.push(f.name);
    }
  }

  for (let i = 0; i < files.length; i++) {
    try {
      const response = await fetch(files[i].url);
      const blob = await response.blob();
      zip.file(uniqueNames[i], blob);
    } catch (err) {
      console.error(`Failed to fetch ${files[i].name}:`, err);
    }
    onProgress?.(Math.round(((i + 1) / files.length) * 100));
  }

  const zipBlob = await zip.generateAsync({ type: "blob" });
  const url = URL.createObjectURL(zipBlob);
  await downloadFile(url, zipName);
  URL.revokeObjectURL(url);
}
