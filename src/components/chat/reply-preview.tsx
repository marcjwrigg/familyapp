"use client";

import { cn } from "@/lib/utils";
import type { Message, Profile } from "@/lib/supabase/types";

interface ReplyPreviewProps {
  replyTo: (Message & { sender: Profile }) | null | undefined;
  isOwn: boolean;
}

export function ReplyPreview({ replyTo, isOwn }: ReplyPreviewProps) {
  if (!replyTo) return null;

  const senderName = replyTo.sender?.display_name ?? "Unknown";
  const preview =
    replyTo.type === "image"
      ? "Photo"
      : replyTo.type === "file"
        ? "File"
        : replyTo.content?.slice(0, 80) ?? "";

  return (
    <div
      className={cn(
        "flex items-stretch gap-2 mb-1 text-xs rounded-lg px-2 py-1.5",
        isOwn ? "bg-primary-foreground/10" : "bg-foreground/5"
      )}
    >
      <div
        className={cn(
          "w-0.5 rounded-full flex-shrink-0",
          isOwn ? "bg-primary-foreground/50" : "bg-primary"
        )}
      />
      <div className="min-w-0 flex-1">
        <p
          className={cn(
            "font-semibold truncate",
            isOwn ? "text-primary-foreground/80" : "text-primary"
          )}
        >
          {senderName}
        </p>
        <p
          className={cn(
            "truncate",
            isOwn ? "text-primary-foreground/60" : "text-muted-foreground"
          )}
        >
          {preview}
        </p>
      </div>
    </div>
  );
}
