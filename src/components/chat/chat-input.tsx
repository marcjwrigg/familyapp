"use client";

import { useState, useRef, useCallback } from "react";
import { Send, Paperclip } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { compressImage } from "@/lib/utils/compress-image";

interface ChatInputProps {
  onSend: (content: string, type: string, file?: File) => Promise<void>;
  disabled?: boolean;
}

export function ChatInput({ onSend, disabled = false }: ChatInputProps) {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSendText = useCallback(async () => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;

    setSending(true);
    setText("");

    try {
      await onSend(trimmed, "text");
    } catch (err) {
      console.error("Failed to send message:", err);
      // Restore text on failure
      setText(trimmed);
    } finally {
      setSending(false);
    }
  }, [text, sending, onSend]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      // Enter sends, Shift+Enter adds newline
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        handleSendText();
      }
    },
    [handleSendText]
  );

  const handleFileSelect = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      // Reset the input so the same file can be selected again
      e.target.value = "";

      setSending(true);

      try {
        const isImage = file.type.startsWith("image/");

        if (isImage) {
          // Compress image before sending
          const compressed = await compressImage(file);
          await onSend(file.name, "image", compressed);
        } else {
          await onSend(file.name, "file", file);
        }
      } catch (err) {
        console.error("Failed to send file:", err);
      } finally {
        setSending(false);
      }
    },
    [onSend]
  );

  const isDisabled = disabled || sending;

  return (
    <div className="border-t border-border bg-background px-3 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
      <div className="flex items-end gap-2">
        {/* Attachment button */}
        <Button
          type="button"
          variant="ghost"
          size="icon"
          disabled={isDisabled}
          onClick={() => fileInputRef.current?.click()}
          aria-label="Attach file"
          className="flex-shrink-0 text-muted-foreground hover:text-foreground"
        >
          <Paperclip className="h-5 w-5" />
        </Button>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*,application/pdf,.doc,.docx,.txt,.xlsx,.csv"
          onChange={handleFileSelect}
          className="hidden"
          aria-hidden="true"
        />

        {/* Text input */}
        <Textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Type a message..."
          disabled={isDisabled}
          rows={1}
          className="min-h-9 max-h-32 resize-none rounded-xl border-none bg-muted px-3 py-2 text-sm shadow-none focus-visible:ring-0 focus-visible:border-none"
        />

        {/* Send button */}
        <Button
          type="button"
          size="icon"
          disabled={isDisabled || !text.trim()}
          onClick={handleSendText}
          aria-label="Send message"
          className="flex-shrink-0 rounded-full"
        >
          <Send className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
