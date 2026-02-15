"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { createClient } from "@/lib/supabase/client";
import type {
  MessageWithSender,
  Profile,
  MessageAttachment,
} from "@/lib/supabase/types";
import type { RealtimeChannel } from "@supabase/supabase-js";

interface UseChatReturn {
  messages: MessageWithSender[];
  loading: boolean;
  sendMessage: (
    content: string,
    type: "text" | "image" | "file"
  ) => Promise<void>;
  deleteMessage: (id: string) => Promise<void>;
  subscribeToMessages: () => () => void;
}

export function useChat(chatId: string): UseChatReturn {
  const [messages, setMessages] = useState<MessageWithSender[]>([]);
  const [loading, setLoading] = useState(true);
  const channelRef = useRef<RealtimeChannel | null>(null);
  const supabase = createClient();

  // Fetch all messages for the chat with sender profiles and attachments
  const fetchMessages = useCallback(async () => {
    setLoading(true);

    const { data, error } = await supabase
      .from("messages")
      .select(
        `
        *,
        sender:profiles!sender_id(*),
        attachments:message_attachments(*)
      `
      )
      .eq("chat_id", chatId)
      .order("created_at", { ascending: true });

    if (error) {
      console.error("Failed to fetch messages:", error.message);
      setLoading(false);
      return;
    }

    setMessages(
      (data as (MessageWithSender & { attachments: MessageAttachment[] })[]) ??
        []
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
      .channel(`chat:${chatId}`)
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

          const messageWithSender: MessageWithSender = {
            ...newMessage,
            sender,
            attachments: (attachments as MessageAttachment[]) ?? [],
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
      .subscribe();

    channelRef.current = channel;

    return () => {
      supabase.removeChannel(channel);
      channelRef.current = null;
    };
  }, [chatId, supabase, fetchSenderProfile, updateLastRead]);

  // Send a message
  const sendMessage = useCallback(
    async (content: string, type: "text" | "image" | "file") => {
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
        })
        .select(
          `
          *,
          sender:profiles!sender_id(*),
          attachments:message_attachments(*)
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

  return { messages, loading, sendMessage, deleteMessage, subscribeToMessages };
}
