"use client";

import Link from "next/link";
import { Folder, Globe } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import type { DocumentFolder } from "@/lib/supabase/types";

interface FolderTreeProps {
  folder: DocumentFolder;
}

function formatDate(dateString: string): string {
  return new Date(dateString).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function FolderTree({ folder }: FolderTreeProps) {
  return (
    <Link href={`/documents/${folder.id}`}>
      <Card className="cursor-pointer transition-colors hover:bg-accent">
        <CardContent className="flex items-center gap-3 p-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
            <Folder className="h-5 w-5 text-primary" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <p className="truncate text-sm font-medium">{folder.name}</p>
              {folder.is_public && (
                <Globe className="h-3.5 w-3.5 shrink-0 text-primary" />
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              Created {formatDate(folder.created_at)}
            </p>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
