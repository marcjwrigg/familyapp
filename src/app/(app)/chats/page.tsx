"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { Plus, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { PageHeader } from "@/components/shared/page-header";
import { UserAvatar } from "@/components/shared/avatar";
import { SwipeToDelete } from "@/components/shared/swipe-to-delete";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatMessageTime } from "@/lib/utils/dates";
import type {
  Chat,
  ChatMember,
  Profile,
  Message,
} from "@/lib/supabase/types";

interface ChatListItem {
  chat: Chat;
  members: (ChatMember & { profile: Profile })[];
  lastMessage: Message | null;
  unreadCount: number;
}

export default function ChatsPage() {
  const [chats, setChats] = useState<ChatListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [chatIds, setChatIds] = useState<string[]>([]);

  useEffect(() => {
    async function fetchChats() {
      const supabase = createClient();

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) return;
      setCurrentUserId(user.id);

      // Fetch chats the user is a member of
      const { data: memberRows, error: memberError } = await supabase
        .from("chat_members")
        .select("chat_id")
        .eq("user_id", user.id);

      if (memberError) {
        console.error("Failed to fetch chat memberships:", memberError.message);
        setLoading(false);
        return;
      }

      const ids = (memberRows ?? []).map((r) => r.chat_id);
      setChatIds(ids);

      if (ids.length === 0) {
        setLoading(false);
        return;
      }

      // Fetch chats with members and their profiles
      const { data: chatData, error: chatError } = await supabase
        .from("chats")
        .select(
          `
          *,
          members:chat_members(
            *,
            profile:profiles!user_id(*)
          )
        `
        )
        .in("id", ids);

      if (chatError) {
        console.error("Failed to fetch chats:", chatError.message);
        setLoading(false);
        return;
      }

      // Fetch last message for each chat
      const chatList: ChatListItem[] = await Promise.all(
        (chatData ?? []).map(async (chat) => {
          // Get last message
          const { data: lastMsgData } = await supabase
            .from("messages")
            .select("*")
            .eq("chat_id", chat.id)
            .order("created_at", { ascending: false })
            .limit(1)
            .single();

          // Get the user's chat_member row to calculate unread count
          const memberRow = (
            chat.members as (ChatMember & { profile: Profile })[]
          ).find((m) => m.user_id === user.id);

          let unreadCount = 0;
          if (memberRow?.last_read_at) {
            const { count } = await supabase
              .from("messages")
              .select("*", { count: "exact", head: true })
              .eq("chat_id", chat.id)
              .gt("created_at", memberRow.last_read_at)
              .neq("sender_id", user.id);

            unreadCount = count ?? 0;
          }

          return {
            chat: {
              id: chat.id,
              name: chat.name,
              is_group: chat.is_group,
              created_by: chat.created_by,
              created_at: chat.created_at,
            } as Chat,
            members: chat.members as (ChatMember & { profile: Profile })[],
            lastMessage: (lastMsgData as Message) ?? null,
            unreadCount,
          };
        })
      );

      // Sort by last message time (most recent first)
      chatList.sort((a, b) => {
        const aTime = a.lastMessage?.created_at ?? a.chat.created_at;
        const bTime = b.lastMessage?.created_at ?? b.chat.created_at;
        return new Date(bTime).getTime() - new Date(aTime).getTime();
      });

      setChats(chatList);
      setLoading(false);
    }

    fetchChats();
  }, []);

  // Real-time subscription for new messages
  useEffect(() => {
    if (chatIds.length === 0) return;

    const supabase = createClient();

    const channel = supabase
      .channel("chat-list-messages")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages" },
        (payload) => {
          const newMsg = payload.new as Message;
          // Only process messages for chats we're in
          if (!chatIds.includes(newMsg.chat_id)) return;

          setChats((prev) => {
            const updated = prev.map((item) => {
              if (item.chat.id !== newMsg.chat_id) return item;
              return {
                ...item,
                lastMessage: newMsg,
                unreadCount:
                  newMsg.sender_id === currentUserId
                    ? item.unreadCount
                    : item.unreadCount + 1,
              };
            });

            // Re-sort by last message time
            updated.sort((a, b) => {
              const aTime = a.lastMessage?.created_at ?? a.chat.created_at;
              const bTime = b.lastMessage?.created_at ?? b.chat.created_at;
              return new Date(bTime).getTime() - new Date(aTime).getTime();
            });

            return updated;
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [chatIds, currentUserId]);

  function getChatDisplayName(item: ChatListItem): string {
    if (item.chat.is_group && item.chat.name) {
      return item.chat.name;
    }

    // For 1-to-1, show the other member's name
    const otherMember = item.members.find(
      (m) => m.user_id !== currentUserId
    );
    return otherMember?.profile?.display_name ?? "Chat";
  }

  function getChatAvatarProps(item: ChatListItem): {
    src: string | null;
    name: string;
  } {
    if (item.chat.is_group) {
      return { src: null, name: item.chat.name ?? "Group" };
    }

    const otherMember = item.members.find(
      (m) => m.user_id !== currentUserId
    );
    return {
      src: otherMember?.profile?.avatar_url ?? null,
      name: otherMember?.profile?.display_name ?? "?",
    };
  }

  function getLastMessagePreview(item: ChatListItem): string {
    if (!item.lastMessage) return "No messages yet";
    if (item.lastMessage.type === "image") return "Sent a photo";
    if (item.lastMessage.type === "file") return "Sent a file";
    return item.lastMessage.content ?? "";
  }

  const handleDeleteChat = useCallback(
    async (chatId: string, isCreator: boolean) => {
      const supabase = createClient();

      if (isCreator) {
        // Creator deletes the whole chat (cascade deletes members + messages)
        const { error } = await supabase
          .from("chats")
          .delete()
          .eq("id", chatId);
        if (error) {
          toast.error("Failed to delete chat");
          return;
        }
      } else {
        // Non-creator leaves by removing their membership
        const { error } = await supabase
          .from("chat_members")
          .delete()
          .eq("chat_id", chatId)
          .eq("user_id", currentUserId!);
        if (error) {
          toast.error("Failed to leave chat");
          return;
        }
      }

      setChats((prev) => prev.filter((c) => c.chat.id !== chatId));
    },
    [currentUserId]
  );

  return (
    <div className="flex flex-col min-h-dvh">
      <PageHeader
        title="Chats"
        action={
          <Button variant="ghost" size="icon-sm" asChild>
            <Link href="/chats/new">
              <Plus className="h-5 w-5" />
            </Link>
          </Button>
        }
      />

      <div className="flex-1">
        {loading ? (
          <div className="flex flex-col gap-1 p-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <div
                key={i}
                className="flex items-center gap-3 px-4 py-3 animate-pulse"
              >
                <div className="h-12 w-12 rounded-full bg-muted" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-32 rounded bg-muted" />
                  <div className="h-3 w-48 rounded bg-muted" />
                </div>
              </div>
            ))}
          </div>
        ) : chats.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 py-20 px-4 text-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-muted">
              <MessageCircle className="h-8 w-8 text-muted-foreground" />
            </div>
            <p className="text-sm text-muted-foreground">
              No conversations yet. Start a new chat!
            </p>
            <Button asChild size="sm">
              <Link href="/chats/new">New Chat</Link>
            </Button>
          </div>
        ) : (
          <ul className="flex flex-col">
            {chats.map((item) => {
              const avatarProps = getChatAvatarProps(item);
              const displayName = getChatDisplayName(item);
              const preview = getLastMessagePreview(item);
              const timestamp = item.lastMessage?.created_at ?? item.chat.created_at;
              const isCreator = item.chat.created_by === currentUserId;
              const hasUnread = item.unreadCount > 0;

              return (
                <li key={item.chat.id}>
                  <SwipeToDelete
                    onDelete={() => handleDeleteChat(item.chat.id, isCreator)}
                  >
                    <Link
                      href={`/chats/${item.chat.id}`}
                      className="flex items-center gap-3 px-4 py-3 hover:bg-accent/50 transition-colors active:bg-accent"
                    >
                      <UserAvatar
                        src={avatarProps.src}
                        name={avatarProps.name}
                        size="md"
                        className="h-12 w-12"
                      />

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold truncate">
                            {displayName}
                          </span>
                          <span className={cn(
                            "text-xs whitespace-nowrap flex-shrink-0",
                            hasUnread ? "text-primary font-semibold" : "text-muted-foreground"
                          )}>
                            {formatMessageTime(timestamp)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 mt-0.5">
                          <p className={cn(
                            "text-sm truncate",
                            hasUnread ? "text-foreground font-medium" : "text-muted-foreground"
                          )}>
                            {preview}
                          </p>
                          {hasUnread && (
                            <Badge
                              variant="default"
                              className="h-5 min-w-5 text-[10px] flex-shrink-0"
                            >
                              {item.unreadCount > 99 ? "99+" : item.unreadCount}
                            </Badge>
                          )}
                        </div>
                      </div>
                    </Link>
                  </SwipeToDelete>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
