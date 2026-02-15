"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { Send, Paperclip, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { compressImage } from "@/lib/utils/compress-image";
import type { MessageWithSender } from "@/lib/supabase/types";

interface ChatInputProps {
  onSend: (content: string, type: string, file?: File) => Promise<void>;
  disabled?: boolean;
  replyTo?: MessageWithSender | null;
  onClearReply?: () => void;
  editingMessage?: MessageWithSender | null;
  onCancelEdit?: () => void;
  onEditSubmit?: (id: string, content: string) => Promise<void>;
  onTyping?: () => void;
}

export function ChatInput({
  onSend,
  disabled = false,
  replyTo,
  onClearReply,
  editingMessage,
  onCancelEdit,
  onEditSubmit,
  onTyping,
}: ChatInputProps) {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Pre-fill text when editing
  useEffect(() => {
    if (editingMessage) {
      setText(editingMessage.content ?? "");
      textareaRef.current?.focus();
    }
  }, [editingMessage]);

  const handleSendText = useCallback(async () => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;

    setSending(true);
    setText("");

    try {
      if (editingMessage && onEditSubmit) {
        await onEditSubmit(editingMessage.id, trimmed);
        onCancelEdit?.();
      } else {
        await onSend(trimmed, "text");
      }
    } catch (err) {
      console.error("Failed to send message:", err);
      // Restore text on failure
      setText(trimmed);
    } finally {
      setSending(false);
    }
  }, [text, sending, onSend, editingMessage, onEditSubmit, onCancelEdit]);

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

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      setText(e.target.value);
      onTyping?.();
    },
    [onTyping]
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
      {/* Reply or edit preview bar */}
      {(replyTo || editingMessage) && (
        <div className="flex items-center gap-2 mb-2 px-1">
          <div className="w-0.5 h-8 rounded-full bg-primary flex-shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-xs font-semibold text-primary">
              {editingMessage ? "Editing" : `Replying to ${replyTo?.sender.display_name}`}
            </p>
            <p className="text-xs text-muted-foreground truncate">
              {editingMessage
                ? editingMessage.content
                : replyTo?.type === "image"
                  ? "Photo"
                  : replyTo?.type === "file"
                    ? "File"
                    : replyTo?.content}
            </p>
          </div>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={editingMessage ? onCancelEdit : onClearReply}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>
      )}

      <div className="flex items-end gap-2">
        {/* Attachment button */}
        {!editingMessage && (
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
        )}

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
          ref={textareaRef}
          value={text}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          placeholder={editingMessage ? "Edit message..." : "Type a message..."}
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
          aria-label={editingMessage ? "Save edit" : "Send message"}
          className="flex-shrink-0 rounded-full"
        >
          <Send className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
