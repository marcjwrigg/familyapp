"use client";

import { useEffect, useState, useRef, useCallback, use } from "react";
import { ImageIcon, Search, Users } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useChat } from "@/lib/hooks/use-chat";
import { useMembers, CHAT_MEMBERS_CONFIG } from "@/lib/hooks/use-members";
import { PageHeader } from "@/components/shared/page-header";
import { MessageBubble } from "@/components/chat/message-bubble";
import { ChatInput } from "@/components/chat/chat-input";
import { MessageActionsSheet } from "@/components/chat/message-actions-sheet";
import { ChatSearch } from "@/components/chat/chat-search";
import { TypingIndicator } from "@/components/chat/typing-indicator";
import { MembersDialog } from "@/components/shared/members-dialog";
import { ChatMediaPanel } from "@/components/chat/chat-media-panel";
import { Button } from "@/components/ui/button";
import { format, isToday, isYesterday, isThisYear } from "date-fns";
import type { MessageWithSender, ReactionEmoji } from "@/lib/supabase/types";

function formatDateSeparator(dateStr: string): string {
  const date = new Date(dateStr);
  if (isToday(date)) return "Today";
  if (isYesterday(date)) return "Yesterday";
  if (isThisYear(date)) return format(date, "EEEE, d MMMM");
  return format(date, "EEEE, d MMMM yyyy");
}

function isSameDay(dateA: string, dateB: string): boolean {
  const a = new Date(dateA);
  const b = new Date(dateB);
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export default function ChatPage({
  params,
}: {
  params: Promise<{ chatId: string }>;
}) {
  const { chatId } = use(params);
  const {
    messages,
    loading,
    sendMessage,
    deleteMessage,
    toggleReaction,
    editMessage,
    typingUsers,
    setTyping,
  } = useChat(chatId);
  const {
    members,
    currentUserId,
    isOwner,
    loading: membersLoading,
    addMembers,
    removeMember,
    updateRole,
  } = useMembers(CHAT_MEMBERS_CONFIG, chatId);
  const [chatName, setChatName] = useState("");
  const [isGroup, setIsGroup] = useState(false);
  const [membersOpen, setMembersOpen] = useState(false);
  const [mediaOpen, setMediaOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [replyTo, setReplyTo] = useState<MessageWithSender | null>(null);
  const [editingMessage, setEditingMessage] = useState<MessageWithSender | null>(null);
  const [actionsMessage, setActionsMessage] = useState<MessageWithSender | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const initialScrollDone = useRef(false);

  // Track active chat for push notification suppression
  useEffect(() => {
    const supabase = createClient();
    let mounted = true;

    async function setActiveChat() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user || !mounted) return;

      await supabase.from("user_active_chats").upsert(
        {
          user_id: user.id,
          chat_id: chatId,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "user_id" }
      );
    }

    async function clearActiveChat() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return;

      await supabase
        .from("user_active_chats")
        .delete()
        .eq("user_id", user.id);
    }

    function handleVisibilityChange() {
      if (document.visibilityState === "hidden") {
        clearActiveChat();
      } else {
        setActiveChat();
      }
    }

    setActiveChat();
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      mounted = false;
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      clearActiveChat();
    };
  }, [chatId]);

  // Fetch chat details
  useEffect(() => {
    async function fetchChatDetails() {
      const supabase = createClient();

      const { data: chat } = await supabase
        .from("chats")
        .select("id, name, is_group")
        .eq("id", chatId)
        .single();

      if (chat) {
        setIsGroup(chat.is_group);
        if (chat.is_group && chat.name) {
          setChatName(chat.name);
        }
      }
    }

    fetchChatDetails();
  }, [chatId]);

  // Derive DM chat name from members
  useEffect(() => {
    if (!isGroup && members.length > 0 && currentUserId) {
      const otherMember = members.find((m) => m.user_id !== currentUserId);
      setChatName(otherMember?.profile?.display_name ?? "Chat");
    }
  }, [isGroup, members, currentUserId]);

  // Reset initial scroll flag when navigating to a different chat
  useEffect(() => {
    initialScrollDone.current = false;
  }, [chatId]);

  // Auto-scroll to bottom: instant on first load, smooth on new messages
  useEffect(() => {
    if (messages.length === 0) return;
    if (!initialScrollDone.current) {
      messagesEndRef.current?.scrollIntoView({ behavior: "instant" });
      initialScrollDone.current = true;
    } else {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages]);

  const handleScrollToMessage = useCallback((messageId: string) => {
    const el = document.querySelector(`[data-message-id="${messageId}"]`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      el.classList.add("bg-primary/10");
      setTimeout(() => el.classList.remove("bg-primary/10"), 1500);
    }
  }, []);

  async function handleSend(
    content: string,
    type: string,
    file?: File
  ) {
    if (type === "image" || type === "file") {
      // Upload the file to Supabase storage first
      if (!file) return;

      const supabase = createClient();
      const fileExt = file.name.split(".").pop();
      const filePath = `${chatId}/${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage
        .from("chat-attachments")
        .upload(filePath, file);

      if (uploadError) {
        console.error("Failed to upload file:", uploadError.message);
        return;
      }

      // Store the storage path as the message content
      await sendMessage(filePath, type as "text" | "image" | "file", replyTo?.id);
    } else {
      await sendMessage(content, "text", replyTo?.id);
    }
    setReplyTo(null);
  }

  const handleReply = useCallback((message: MessageWithSender) => {
    setEditingMessage(null);
    setReplyTo(message);
  }, []);

  const handleEdit = useCallback((message: MessageWithSender) => {
    setReplyTo(null);
    setEditingMessage(message);
  }, []);

  const handleReact = useCallback(
    (messageId: string, emoji: ReactionEmoji) => {
      toggleReaction(messageId, emoji);
    },
    [toggleReaction]
  );

  const handleTyping = useCallback(() => {
    setTyping(true);
  }, [setTyping]);

  return (
    <div className="flex flex-col h-dvh -mb-20">
      <PageHeader
        backHref="/chats"
        title={chatName}
        action={
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setSearchOpen(!searchOpen)}
            >
              <Search className="h-5 w-5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setMediaOpen(true)}
            >
              <ImageIcon className="h-5 w-5" />
            </Button>
            {isGroup && (
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setMembersOpen(true)}
              >
                <Users className="h-5 w-5" />
              </Button>
            )}
          </div>
        }
      />

      {/* Search bar */}
      <ChatSearch
        messages={messages}
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onScrollToMessage={handleScrollToMessage}
      />

      {/* Messages area */}
      <div
        ref={scrollContainerRef}
        className="flex-1 overflow-y-auto px-4 py-3"
      >
        {loading ? (
          <div className="flex flex-col gap-3 py-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className={`flex gap-2 animate-pulse ${
                  i % 2 === 0 ? "justify-start" : "justify-end"
                }`}
              >
                {i % 2 === 0 && (
                  <div className="h-8 w-8 rounded-full bg-muted flex-shrink-0" />
                )}
                <div
                  className={`rounded-2xl bg-muted ${
                    i % 3 === 0 ? "h-10 w-48" : i % 3 === 1 ? "h-10 w-32" : "h-16 w-56"
                  }`}
                />
              </div>
            ))}
          </div>
        ) : messages.length === 0 ? (
          <div className="flex items-center justify-center h-full">
            <p className="text-sm text-muted-foreground text-center">
              No messages yet. Say hello!
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-1">
            {messages.map((message, index) => {
              const prevMessage = index > 0 ? messages[index - 1] : null;
              const showDateSeparator =
                !prevMessage ||
                !isSameDay(prevMessage.created_at, message.created_at);

              return (
                <div key={message.id}>
                  {showDateSeparator && (
                    <div className="flex items-center justify-center py-3">
                      <span className="text-xs text-muted-foreground bg-muted/60 px-3 py-1 rounded-full">
                        {formatDateSeparator(message.created_at)}
                      </span>
                    </div>
                  )}
                  <MessageBubble
                    message={message}
                    isOwn={message.sender_id === currentUserId}
                    showSenderName={isGroup}
                    currentUserId={currentUserId}
                    onLongPress={setActionsMessage}
                    onToggleReaction={handleReact}
                  />
                </div>
              );
            })}
            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Typing indicator */}
      <TypingIndicator typingUsers={typingUsers} />

      {/* Chat input */}
      <ChatInput
        onSend={handleSend}
        disabled={loading}
        replyTo={replyTo}
        onClearReply={() => setReplyTo(null)}
        editingMessage={editingMessage}
        onCancelEdit={() => setEditingMessage(null)}
        onEditSubmit={editMessage}
        onTyping={handleTyping}
      />

      {/* Message actions sheet */}
      <MessageActionsSheet
        message={actionsMessage}
        isOwn={actionsMessage?.sender_id === currentUserId}
        open={!!actionsMessage}
        onOpenChange={(open) => {
          if (!open) setActionsMessage(null);
        }}
        onReply={handleReply}
        onReact={handleReact}
        onEdit={handleEdit}
        onDelete={deleteMessage}
      />

      {/* Media panel */}
      <ChatMediaPanel
        chatId={chatId}
        open={mediaOpen}
        onOpenChange={setMediaOpen}
      />

      {/* Members dialog */}
      <MembersDialog
        open={membersOpen}
        onOpenChange={setMembersOpen}
        members={members}
        currentUserId={currentUserId}
        isOwner={isOwner}
        loading={membersLoading}
        onAddMembers={addMembers}
        onRemoveMember={removeMember}
        onUpdateRole={updateRole}
        availableRoles={CHAT_MEMBERS_CONFIG.allRoles}
      />
    </div>
  );
}
