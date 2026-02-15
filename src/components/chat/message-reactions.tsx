"use client";

import { cn } from "@/lib/utils";
import type { MessageReaction, ReactionEmoji } from "@/lib/supabase/types";

const EMOJI_MAP: Record<ReactionEmoji, string> = {
  thumbsup: "\u{1F44D}",
  heart: "\u{2764}\u{FE0F}",
  laugh: "\u{1F602}",
  surprised: "\u{1F62E}",
  sad: "\u{1F622}",
  angry: "\u{1F621}",
};

interface MessageReactionsProps {
  reactions: MessageReaction[];
  currentUserId: string | null;
  onToggle: (emoji: ReactionEmoji) => void;
  isOwn: boolean;
}

export function MessageReactions({
  reactions,
  currentUserId,
  onToggle,
  isOwn,
}: MessageReactionsProps) {
  if (!reactions || reactions.length === 0) return null;

  // Group reactions by emoji
  const grouped = reactions.reduce(
    (acc, r) => {
      acc[r.emoji] = acc[r.emoji] || [];
      acc[r.emoji].push(r);
      return acc;
    },
    {} as Record<string, MessageReaction[]>
  );

  return (
    <div className={cn("flex flex-wrap gap-1 mt-1", isOwn ? "justify-end" : "justify-start")}>
      {Object.entries(grouped).map(([emoji, items]) => {
        const hasReacted = items.some((r) => r.user_id === currentUserId);
        return (
          <button
            key={emoji}
            type="button"
            onClick={() => onToggle(emoji as ReactionEmoji)}
            className={cn(
              "flex items-center gap-1 rounded-full px-2 py-0.5 text-xs transition-colors border",
              hasReacted
                ? "bg-primary/10 border-primary/30 text-foreground"
                : "bg-muted/60 border-transparent text-muted-foreground hover:bg-muted"
            )}
          >
            <span>{EMOJI_MAP[emoji as ReactionEmoji]}</span>
            <span>{items.length}</span>
          </button>
        );
      })}
    </div>
  );
}
