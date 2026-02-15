"use client";

import { Copy, MessageSquareReply, Pencil, Trash2 } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import type { MessageWithSender, ReactionEmoji } from "@/lib/supabase/types";

const REACTION_EMOJIS: { emoji: ReactionEmoji; label: string; icon: string }[] = [
  { emoji: "thumbsup", label: "Thumbs up", icon: "\u{1F44D}" },
  { emoji: "heart", label: "Heart", icon: "\u{2764}\u{FE0F}" },
  { emoji: "laugh", label: "Laugh", icon: "\u{1F602}" },
  { emoji: "surprised", label: "Surprised", icon: "\u{1F62E}" },
  { emoji: "sad", label: "Sad", icon: "\u{1F622}" },
  { emoji: "angry", label: "Angry", icon: "\u{1F621}" },
];

interface MessageActionsSheetProps {
  message: MessageWithSender | null;
  isOwn: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onReply: (message: MessageWithSender) => void;
  onReact: (messageId: string, emoji: ReactionEmoji) => void;
  onEdit?: (message: MessageWithSender) => void;
  onDelete?: (id: string) => Promise<void>;
}

export function MessageActionsSheet({
  message,
  isOwn,
  open,
  onOpenChange,
  onReply,
  onReact,
  onEdit,
  onDelete,
}: MessageActionsSheetProps) {
  if (!message) return null;

  const handleReact = (emoji: ReactionEmoji) => {
    onReact(message.id, emoji);
    onOpenChange(false);
  };

  const handleReply = () => {
    onReply(message);
    onOpenChange(false);
  };

  const handleCopy = async () => {
    if (message.content) {
      await navigator.clipboard.writeText(message.content);
    }
    onOpenChange(false);
  };

  const handleEdit = () => {
    onEdit?.(message);
    onOpenChange(false);
  };

  const handleDelete = async () => {
    await onDelete?.(message.id);
    onOpenChange(false);
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="rounded-t-2xl">
        <SheetHeader className="sr-only">
          <SheetTitle>Message Actions</SheetTitle>
        </SheetHeader>

        {/* Reaction emoji row */}
        <div className="flex items-center justify-center gap-3 pb-4">
          {REACTION_EMOJIS.map((r) => (
            <button
              key={r.emoji}
              type="button"
              onClick={() => handleReact(r.emoji)}
              className="flex h-10 w-10 items-center justify-center rounded-full text-xl hover:bg-muted transition-colors"
              aria-label={r.label}
            >
              {r.icon}
            </button>
          ))}
        </div>

        {/* Action buttons */}
        <div className="flex flex-col gap-1">
          <Button
            variant="ghost"
            className="justify-start gap-3 h-12"
            onClick={handleReply}
          >
            <MessageSquareReply className="h-5 w-5" />
            Reply
          </Button>

          {message.type === "text" && (
            <Button
              variant="ghost"
              className="justify-start gap-3 h-12"
              onClick={handleCopy}
            >
              <Copy className="h-5 w-5" />
              Copy
            </Button>
          )}

          {isOwn && message.type === "text" && onEdit && (
            <Button
              variant="ghost"
              className="justify-start gap-3 h-12"
              onClick={handleEdit}
            >
              <Pencil className="h-5 w-5" />
              Edit
            </Button>
          )}

          {isOwn && onDelete && (
            <Button
              variant="ghost"
              className="justify-start gap-3 h-12 text-destructive hover:text-destructive"
              onClick={handleDelete}
            >
              <Trash2 className="h-5 w-5" />
              Delete
            </Button>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
