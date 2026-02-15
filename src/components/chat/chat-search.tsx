"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronUp, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { MessageWithSender } from "@/lib/supabase/types";

interface ChatSearchProps {
  messages: MessageWithSender[];
  open: boolean;
  onClose: () => void;
  onScrollToMessage: (messageId: string) => void;
}

export function ChatSearch({
  messages,
  open,
  onClose,
  onScrollToMessage,
}: ChatSearchProps) {
  const [query, setQuery] = useState("");
  const [currentIndex, setCurrentIndex] = useState(0);

  const matches = useMemo(() => {
    if (!query.trim()) return [];
    const lower = query.toLowerCase();
    return messages.filter(
      (m) =>
        m.type === "text" &&
        m.content?.toLowerCase().includes(lower)
    );
  }, [messages, query]);

  const navigateTo = useCallback(
    (index: number) => {
      if (matches.length === 0) return;
      const clamped = ((index % matches.length) + matches.length) % matches.length;
      setCurrentIndex(clamped);
      onScrollToMessage(matches[clamped].id);
    },
    [matches, onScrollToMessage]
  );

  useEffect(() => {
    if (matches.length > 0) {
      setCurrentIndex(0);
      onScrollToMessage(matches[0].id);
    }
  }, [matches, onScrollToMessage]);

  if (!open) return null;

  return (
    <div className="flex items-center gap-2 border-b border-border bg-background px-3 py-2">
      <Search className="h-4 w-4 text-muted-foreground flex-shrink-0" />
      <Input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search messages..."
        className="h-8 border-none bg-transparent shadow-none focus-visible:ring-0 px-0"
        autoFocus
      />
      {matches.length > 0 && (
        <span className="text-xs text-muted-foreground whitespace-nowrap">
          {currentIndex + 1}/{matches.length}
        </span>
      )}
      <div className="flex items-center gap-0.5 flex-shrink-0">
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => navigateTo(currentIndex - 1)}
          disabled={matches.length === 0}
        >
          <ChevronUp className="h-4 w-4" />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => navigateTo(currentIndex + 1)}
          disabled={matches.length === 0}
        >
          <ChevronDown className="h-4 w-4" />
        </Button>
        <Button variant="ghost" size="icon-sm" onClick={onClose}>
          <X className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
