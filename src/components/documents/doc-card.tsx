"use client";

import { useCallback, useRef, useState } from "react";
import { Download, FileImage, FileText, File, FileSpreadsheet, Loader2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { DocumentViewer } from "@/components/documents/document-viewer";
import { createClient } from "@/lib/supabase/client";
import { downloadFile } from "@/lib/utils/download";
import type { Document } from "@/lib/supabase/types";

interface DocCardProps {
  document: Document;
  onLongPress?: (doc: Document) => void;
}

function getFileIcon(fileType: string) {
  if (fileType.startsWith("image/")) return FileImage;
  if (fileType === "application/pdf") return FileText;
  if (
    fileType.includes("spreadsheet") ||
    fileType.includes("excel") ||
    fileType === "text/csv"
  )
    return FileSpreadsheet;
  if (fileType.includes("document") || fileType.includes("word"))
    return FileText;
  return File;
}

function formatFileSize(bytes: number | null): string {
  if (bytes === null || bytes === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

function formatDate(dateString: string): string {
  return new Date(dateString).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function extractStoragePath(fileUrl: string): string {
  // file_url may be a full public URL or just a storage path
  const marker = "/object/public/documents/";
  const idx = fileUrl.indexOf(marker);
  if (idx !== -1) return fileUrl.substring(idx + marker.length);
  return fileUrl;
}

export function DocCard({ document, onLongPress }: DocCardProps) {
  const Icon = getFileIcon(document.file_type);
  const [loading, setLoading] = useState(false);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [signedUrl, setSignedUrl] = useState<string | null>(null);

  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handlePointerDown = useCallback(() => {
    if (!onLongPress) return;
    longPressTimer.current = setTimeout(() => {
      navigator.vibrate?.(50);
      onLongPress(document);
    }, 500);
  }, [onLongPress, document]);

  const handlePointerUp = useCallback(() => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  }, []);

  const isViewable =
    document.file_type === "application/pdf" ||
    document.file_type.startsWith("image/");

  const getSignedUrl = async (): Promise<string | null> => {
    const supabase = createClient();
    const path = extractStoragePath(document.file_url);
    const { data, error } = await supabase.storage
      .from("documents")
      .createSignedUrl(path, 300);
    if (error || !data?.signedUrl) {
      console.error("Failed to get signed URL:", error);
      return null;
    }
    return data.signedUrl;
  };

  const handleClick = async () => {
    setLoading(true);
    try {
      const url = await getSignedUrl();
      if (!url) return;

      if (isViewable) {
        setSignedUrl(url);
        setViewerOpen(true);
      } else {
        downloadFile(url, document.name);
      }
    } catch (err) {
      console.error("Failed to open document:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleDownload = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setLoading(true);
    try {
      const url = await getSignedUrl();
      if (url) downloadFile(url, document.name);
    } catch (err) {
      console.error("Failed to download document:", err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Card
        className="cursor-pointer transition-colors hover:bg-accent select-none"
        onClick={handleClick}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        onContextMenu={(e) => { if (onLongPress) e.preventDefault(); }}
      >
        <CardContent className="flex items-center gap-3 p-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted">
            {loading ? (
              <Loader2 className="h-5 w-5 text-muted-foreground animate-spin" />
            ) : (
              <Icon className="h-5 w-5 text-muted-foreground" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{document.name}</p>
            <p className="text-xs text-muted-foreground">
              {formatFileSize(document.file_size)} &middot;{" "}
              {formatDate(document.created_at)}
            </p>
          </div>
          <Button
            variant="ghost"
            size="icon-sm"
            className="flex-shrink-0"
            onClick={handleDownload}
            disabled={loading}
          >
            <Download className="h-4 w-4 text-muted-foreground" />
            <span className="sr-only">Download</span>
          </Button>
        </CardContent>
      </Card>

      {isViewable && signedUrl && (
        <DocumentViewer
          open={viewerOpen}
          onOpenChange={setViewerOpen}
          url={signedUrl}
          name={document.name}
          fileType={document.file_type}
        />
      )}
    </>
  );
}
