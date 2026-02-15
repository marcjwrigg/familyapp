import JSZip from "jszip";

/** Download a single file from a URL */
export function downloadUrl(url: string, filename: string) {
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  a.click();
}

/** Download multiple files as a zip. Calls onProgress(0-100) as files are fetched. */
export async function downloadAsZip(
  files: { url: string; name: string }[],
  zipName: string,
  onProgress?: (percent: number) => void,
) {
  const zip = new JSZip();

  // Deduplicate filenames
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
  downloadUrl(url, zipName);
  URL.revokeObjectURL(url);
}
