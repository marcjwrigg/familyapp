"use client";

import { useCallback, useState } from "react";
import { Download, Loader2, X, ZoomIn, ZoomOut } from "lucide-react";
import { Document, Page, pdfjs } from "react-pdf";
import "react-pdf/dist/Page/AnnotationLayer.css";
import "react-pdf/dist/Page/TextLayer.css";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import { VisuallyHidden } from "@radix-ui/react-visually-hidden";

pdfjs.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

interface DocumentViewerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  url: string;
  name: string;
  fileType: string;
}

function downloadUrl(url: string, filename: string) {
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  a.click();
}

function PdfViewer({ url }: { url: string }) {
  const [numPages, setNumPages] = useState<number>(0);
  const [scale, setScale] = useState(1);

  const onLoadSuccess = useCallback(({ numPages }: { numPages: number }) => {
    setNumPages(numPages);
  }, []);

  return (
    <div className="flex flex-col h-full w-full">
      {/* Zoom controls */}
      <div className="flex items-center justify-center gap-2 py-2 bg-background/80 backdrop-blur-sm">
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => setScale((s) => Math.max(0.5, s - 0.25))}
          disabled={scale <= 0.5}
        >
          <ZoomOut className="h-4 w-4" />
        </Button>
        <span className="text-xs text-muted-foreground w-12 text-center">
          {Math.round(scale * 100)}%
        </span>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => setScale((s) => Math.min(3, s + 0.25))}
          disabled={scale >= 3}
        >
          <ZoomIn className="h-4 w-4" />
        </Button>
      </div>

      {/* Scrollable pages */}
      <div className="flex-1 overflow-auto">
        <Document
          file={url}
          onLoadSuccess={onLoadSuccess}
          loading={
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          }
          error={
            <div className="flex flex-col items-center gap-2 py-12">
              <p className="text-sm text-muted-foreground">Failed to load PDF</p>
              <Button variant="outline" size="sm" onClick={() => downloadUrl(url, "document.pdf")}>
                Download instead
              </Button>
            </div>
          }
        >
          {Array.from({ length: numPages }, (_, i) => (
            <Page
              key={i + 1}
              pageNumber={i + 1}
              scale={scale}
              className="mx-auto mb-2 shadow-md [&_canvas]:!mx-auto"
              loading={
                <div className="flex items-center justify-center h-[400px]">
                  <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                </div>
              }
            />
          ))}
        </Document>
        {numPages > 0 && (
          <p className="text-center text-xs text-muted-foreground pb-4">
            {numPages} {numPages === 1 ? "page" : "pages"}
          </p>
        )}
      </div>
    </div>
  );
}

export function DocumentViewer({
  open,
  onOpenChange,
  url,
  name,
  fileType,
}: DocumentViewerProps) {
  const isImage = fileType.startsWith("image/");
  const isPdf = fileType === "application/pdf";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="flex h-dvh max-h-dvh w-screen max-w-none flex-col gap-0 border-none bg-black p-0 sm:rounded-none [&>button]:hidden"
        onPointerDownOutside={(e) => e.preventDefault()}
        onInteractOutside={(e) => e.preventDefault()}
      >
        <VisuallyHidden>
          <DialogTitle>{name}</DialogTitle>
        </VisuallyHidden>

        {/* Top bar */}
        <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-between p-4 bg-gradient-to-b from-black/60 to-transparent">
          <span className="text-sm text-white/80 truncate mr-2">{name}</span>
          <div className="flex items-center gap-1 flex-shrink-0">
            <Button
              variant="ghost"
              size="icon"
              className="text-white hover:bg-white/20"
              onClick={() => downloadUrl(url, name)}
            >
              <Download className="h-5 w-5" />
              <span className="sr-only">Download</span>
            </Button>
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

        {/* Content */}
        {isImage && (
          <div className="flex flex-1 items-center justify-center pt-14 overflow-auto">
            <img
              src={url}
              alt={name}
              className="max-h-full max-w-full object-contain"
            />
          </div>
        )}
        {isPdf && (
          <div className="flex-1 pt-14 bg-background overflow-hidden">
            <PdfViewer url={url} />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
