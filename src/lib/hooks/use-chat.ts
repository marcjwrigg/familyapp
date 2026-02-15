"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import { withRetry } from "@/lib/utils/retry";
import type {
  MessageWithSender,
  Profile,
  MessageAttachment,
  MessageReaction,
  ReactionEmoji,
} from "@/lib/supabase/types";
import type { RealtimeChannel } from "@supabase/supabase-js";

interface UseChatReturn {
  messages: MessageWithSender[];
  loading: boolean;
  sendMessage: (
    content: string,
    type: "text" | "image" | "file",
    replyToId?: string
  ) => Promise<void>;
  deleteMessage: (id: string) => Promise<void>;
  toggleReaction: (messageId: string, emoji: ReactionEmoji) => Promise<void>;
  editMessage: (id: string, newContent: string) => Promise<void>;
  typingUsers: string[];
  setTyping: (isTyping: boolean) => void;
  subscribeToMessages: () => () => void;
}

export function useChat(chatId: string): UseChatReturn {
  const [messages, setMessages] = useState<MessageWithSender[]>([]);
  const [loading, setLoading] = useState(true);
  const [typingUsers, setTypingUsers] = useState<string[]>([]);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const currentUserIdRef = useRef<string | null>(null);
  const supabase = createClient();

  // Get current user ID on mount
  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) currentUserIdRef.current = user.id;
    });
  }, [supabase]);

  // Fetch all messages for the chat with sender profiles, attachments, reactions, and reply_to
  const fetchMessages = useCallback(async () => {
    setLoading(true);

    const { data, error } = await withRetry(async () =>
      await supabase
        .from("messages")
        .select(
          `
          *,
          sender:profiles!sender_id(*),
          attachments:message_attachments(*),
          reactions:message_reactions(*),
          reply_to:messages!reply_to_id(*, sender:profiles!sender_id(*))
        `
        )
        .eq("chat_id", chatId)
        .order("created_at", { ascending: true })
    );

    if (error) {
      console.error("Failed to fetch messages:", error.message);
      setLoading(false);
      return;
    }

    setMessages(
      (data as MessageWithSender[]) ?? []
    );
    setLoading(false);
  }, [chatId, supabase]);

  // Update last_read_at for the current user in this chat
  const updateLastRead = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) return;

    await supabase
      .from("chat_members")
      .update({ last_read_at: new Date().toISOString() })
      .eq("chat_id", chatId)
      .eq("user_id", user.id);
  }, [chatId, supabase]);

  // Fetch sender profile for a new realtime message
  const fetchSenderProfile = useCallback(
    async (senderId: string): Promise<Profile | null> => {
      const { data, error } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", senderId)
        .single();

      if (error) {
        console.error("Failed to fetch sender profile:", error.message);
        return null;
      }

      return data as Profile;
    },
    [supabase]
  );

  // Subscribe to new messages via Supabase Realtime
  const subscribeToMessages = useCallback(() => {
    const channel = supabase
      .channel(`chat:${chatId}`, { config: { presence: { key: currentUserIdRef.current ?? "anon" } } })
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `chat_id=eq.${chatId}`,
        },
        async (payload) => {
          const newMessage = payload.new as MessageWithSender;

          // Fetch the sender profile for the new message
          const sender = await fetchSenderProfile(newMessage.sender_id);
          if (!sender) return;

          // Fetch attachments for the new message
          const { data: attachments } = await supabase
            .from("message_attachments")
            .select("*")
            .eq("message_id", newMessage.id);

          // Fetch reply_to if exists
          let replyTo = null;
          if (newMessage.reply_to_id) {
            const { data: replyData } = await supabase
              .from("messages")
              .select("*, sender:profiles!sender_id(*)")
              .eq("id", newMessage.reply_to_id)
              .single();
            replyTo = replyData;
          }

          const messageWithSender: MessageWithSender = {
            ...newMessage,
            sender,
            attachments: (attachments as MessageAttachment[]) ?? [],
            reactions: [],
            reply_to: replyTo,
          };

          setMessages((prev) => {
            // Avoid duplicates (e.g. if we sent the message ourselves)
            if (prev.some((m) => m.id === messageWithSender.id)) return prev;
            return [...prev, messageWithSender];
          });

          // Update last_read_at since we're actively viewing
          updateLastRead();
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "messages",
          filter: `chat_id=eq.${chatId}`,
        },
        (payload) => {
          const updated = payload.new as MessageWithSender;
          setMessages((prev) =>
            prev.map((m) =>
              m.id === updated.id
                ? { ...m, content: updated.content, edited_at: updated.edited_at }
                : m
            )
          );
        }
      )
      .on(
        "postgres_changes",
        {
          event: "DELETE",
          schema: "public",
          table: "messages",
          filter: `chat_id=eq.${chatId}`,
        },
        (payload) => {
          const deletedId = (payload.old as { id: string }).id;
          setMessages((prev) => prev.filter((m) => m.id !== deletedId));
        }
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "message_reactions",
        },
        (payload) => {
          const reaction = payload.new as MessageReaction;
          setMessages((prev) =>
            prev.map((m) => {
              if (m.id !== reaction.message_id) return m;
              const existing = m.reactions ?? [];
              if (existing.some((r) => r.id === reaction.id)) return m;
              return { ...m, reactions: [...existing, reaction] };
            })
          );
        }
      )
      .on(
        "postgres_changes",
        {
          event: "DELETE",
          schema: "public",
          table: "message_reactions",
        },
        (payload) => {
          const deleted = payload.old as { id: string; message_id: string };
          setMessages((prev) =>
            prev.map((m) => {
              if (m.id !== deleted.message_id) return m;
              return {
                ...m,
                reactions: (m.reactions ?? []).filter((r) => r.id !== deleted.id),
              };
            })
          );
        }
      )
      // Presence for typing indicators
      .on("presence", { event: "sync" }, () => {
        const state = channel.presenceState();
        const typing: string[] = [];
        for (const [userId, presences] of Object.entries(state)) {
          if (userId === currentUserIdRef.current) continue;
          const latest = presences[presences.length - 1] as { typing?: boolean; display_name?: string };
          if (latest?.typing) {
            typing.push(latest.display_name ?? "Someone");
          }
        }
        setTypingUsers(typing);
      })
      .subscribe();

    channelRef.current = channel;

    return () => {
      supabase.removeChannel(channel);
      channelRef.current = null;
    };
  }, [chatId, supabase, fetchSenderProfile, updateLastRead]);

  // Send a message
  const sendMessage = useCallback(
    async (content: string, type: "text" | "image" | "file", replyToId?: string) => {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        console.error("User not authenticated");
        return;
      }

      const { data, error } = await supabase
        .from("messages")
        .insert({
          chat_id: chatId,
          sender_id: user.id,
          content,
          type,
          reply_to_id: replyToId ?? null,
        })
        .select(
          `
          *,
          sender:profiles!sender_id(*),
          attachments:message_attachments(*),
          reactions:message_reactions(*),
          reply_to:messages!reply_to_id(*, sender:profiles!sender_id(*))
        `
        )
        .single();

      if (error) {
        console.error("Failed to send message:", error.message);
        return;
      }

      const sentMessage = data as MessageWithSender;

      setMessages((prev) => {
        if (prev.some((m) => m.id === sentMessage.id)) return prev;
        return [...prev, sentMessage];
      });

      // Clear typing indicator on send
      setTyping(false);
    },
    [chatId, supabase]
  );

  // Delete a message
  const deleteMessage = useCallback(
    async (id: string) => {
      const { error } = await supabase
        .from("messages")
        .delete()
        .eq("id", id);

      if (error) {
        console.error("Failed to delete message:", error.message);
        return;
      }

      setMessages((prev) => prev.filter((m) => m.id !== id));
    },
    [supabase]
  );

  // Toggle a reaction on a message (optimistic)
  const toggleReaction = useCallback(
    async (messageId: string, emoji: ReactionEmoji) => {
      const userId = currentUserIdRef.current;
      if (!userId) return;

      const message = messages.find((m) => m.id === messageId);
      const existingReaction = (message?.reactions ?? []).find(
        (r) => r.user_id === userId && r.emoji === emoji
      );

      if (existingReaction) {
        // Optimistic remove
        setMessages((prev) =>
          prev.map((m) =>
            m.id === messageId
              ? { ...m, reactions: (m.reactions ?? []).filter((r) => r.id !== existingReaction.id) }
              : m
          )
        );

        const { error } = await supabase
          .from("message_reactions")
          .delete()
          .eq("id", existingReaction.id);

        if (error) {
          // Revert on error
          setMessages((prev) =>
            prev.map((m) =>
              m.id === messageId
                ? { ...m, reactions: [...(m.reactions ?? []), existingReaction] }
                : m
            )
          );
        }
      } else {
        // Optimistic add
        const tempId = crypto.randomUUID();
        const tempReaction: MessageReaction = {
          id: tempId,
          message_id: messageId,
          user_id: userId,
          emoji,
          created_at: new Date().toISOString(),
        };

        setMessages((prev) =>
          prev.map((m) =>
            m.id === messageId
              ? { ...m, reactions: [...(m.reactions ?? []), tempReaction] }
              : m
          )
        );

        const { data, error } = await supabase
          .from("message_reactions")
          .insert({ message_id: messageId, user_id: userId, emoji })
          .select()
          .single();

        if (error) {
          // Revert on error
          setMessages((prev) =>
            prev.map((m) =>
              m.id === messageId
                ? { ...m, reactions: (m.reactions ?? []).filter((r) => r.id !== tempId) }
                : m
            )
          );
        } else if (data) {
          // Replace temp with real
          setMessages((prev) =>
            prev.map((m) =>
              m.id === messageId
                ? {
                    ...m,
                    reactions: (m.reactions ?? []).map((r) =>
                      r.id === tempId ? (data as MessageReaction) : r
                    ),
                  }
                : m
            )
          );
        }
      }
    },
    [messages, supabase]
  );

  // Edit a message
  const editMessage = useCallback(
    async (id: string, newContent: string) => {
      const { error } = await supabase
        .from("messages")
        .update({ content: newContent, edited_at: new Date().toISOString() })
        .eq("id", id);

      if (error) {
        console.error("Failed to edit message:", error.message);
        return;
      }

      setMessages((prev) =>
        prev.map((m) =>
          m.id === id
            ? { ...m, content: newContent, edited_at: new Date().toISOString() }
            : m
        )
      );
    },
    [supabase]
  );

  // Typing indicator
  const setTyping = useCallback(
    (isTyping: boolean) => {
      const channel = channelRef.current;
      if (!channel) return;

      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = null;
      }

      if (isTyping) {
        supabase.auth.getUser().then(({ data: { user } }) => {
          if (!user) return;
          supabase
            .from("profiles")
            .select("display_name")
            .eq("id", user.id)
            .single()
            .then(({ data: profile }) => {
              channel.track({
                typing: true,
                display_name: profile?.display_name ?? "Someone",
              });
            });
        });

        // Auto-untrack after 2 seconds of no activity
        typingTimeoutRef.current = setTimeout(() => {
          channel.untrack();
        }, 2000);
      } else {
        channel.untrack();
      }
    },
    [supabase]
  );

  // Initial fetch and mark as read
  useEffect(() => {
    fetchMessages();
    updateLastRead();
  }, [fetchMessages, updateLastRead]);

  // Set up realtime subscription
  useEffect(() => {
    const unsubscribe = subscribeToMessages();
    return unsubscribe;
  }, [subscribeToMessages]);

  return {
    messages,
    loading,
    sendMessage,
    deleteMessage,
    toggleReaction,
    editMessage,
    typingUsers,
    setTyping,
    subscribeToMessages,
  };
}
