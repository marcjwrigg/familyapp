"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { withRetry } from "@/lib/utils/retry";
import type { List, ListItem } from "@/lib/supabase/types";
import type { RealtimeChannel } from "@supabase/supabase-js";

export function useLists() {
  const [lists, setLists] = useState<(List & { itemCount: number; completedCount: number })[]>([]);
  const [loading, setLoading] = useState(true);
  const supabase = createClient();

  const fetchLists = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await withRetry(async () =>
        await supabase
          .from("lists")
          .select("*, list_members!inner(user_id)")
          .order("updated_at", { ascending: false })
      );

      if (error) throw error;

      // Fetch item counts for each list
      const listsWithCounts = await Promise.all(
        (data ?? []).map(async (list) => {
          const { count: itemCount } = await supabase
            .from("list_items")
            .select("*", { count: "exact", head: true })
            .eq("list_id", list.id);

          const { count: completedCount } = await supabase
            .from("list_items")
            .select("*", { count: "exact", head: true })
            .eq("list_id", list.id)
            .eq("completed", true);

          return {
            id: list.id,
            name: list.name,
            type: list.type as "shopping" | "todo",
            created_by: list.created_by,
            created_at: list.created_at,
            updated_at: list.updated_at,
            itemCount: itemCount ?? 0,
            completedCount: completedCount ?? 0,
          };
        })
      );

      setLists(listsWithCounts);
    } catch (error) {
      console.error("Error fetching lists:", error);
    } finally {
      setLoading(false);
    }
  }, [supabase]);

  useEffect(() => {
    fetchLists();
  }, [fetchLists]);

  const createList = useCallback(
    async (name: string, type: "shopping" | "todo") => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      const { data: list, error } = await supabase
        .from("lists")
        .insert({ name, type, created_by: user.id })
        .select()
        .single();

      if (error) throw error;

      // Add self as owner
      const { error: memberError } = await supabase
        .from("list_members")
        .insert({ list_id: list.id, user_id: user.id, role: "owner" });

      if (memberError) throw memberError;

      await fetchLists();
      return list;
    },
    [supabase, fetchLists]
  );

  const deleteList = useCallback(
    async (id: string) => {
      const { error } = await supabase.from("lists").delete().eq("id", id);
      if (error) throw error;
      setLists((prev) => prev.filter((l) => l.id !== id));
    },
    [supabase]
  );

  return { lists, loading, createList, deleteList, refetch: fetchLists };
}

export function useListItems(listId: string) {
  const [items, setItems] = useState<ListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const supabase = createClient();

  const fetchItems = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await withRetry(async () =>
        await supabase
          .from("list_items")
          .select("*")
          .eq("list_id", listId)
          .order("completed", { ascending: true })
          .order("position", { ascending: true })
          .order("created_at", { ascending: false })
      );

      if (error) throw error;
      setItems(data ?? []);
    } catch (error) {
      console.error("Error fetching list items:", error);
    } finally {
      setLoading(false);
    }
  }, [listId, supabase]);

  useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  // Realtime subscription for list items
  useEffect(() => {
    const channel: RealtimeChannel = supabase
      .channel(`list-items:${listId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "list_items",
          filter: `list_id=eq.${listId}`,
        },
        () => {
          fetchItems();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [listId, supabase, fetchItems]);

  const addItem = useCallback(
    async (text: string) => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");

      // Get max position
      const maxPos = items.length > 0 ? Math.max(...items.map((i) => i.position)) : 0;

      const { error } = await supabase.from("list_items").insert({
        list_id: listId,
        text,
        position: maxPos + 1000,
        created_by: user.id,
      });

      if (error) throw error;
    },
    [listId, items, supabase]
  );

  const toggleItem = useCallback(
    async (itemId: string, completed: boolean) => {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      // Optimistic update
      setItems((prev) =>
        prev.map((i) =>
          i.id === itemId
            ? { ...i, completed, completed_by: completed ? user?.id ?? null : null }
            : i
        )
      );

      const { error } = await supabase
        .from("list_items")
        .update({
          completed,
          completed_by: completed ? user?.id ?? null : null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", itemId);

      if (error) {
        console.error("Failed to toggle item:", error);
        fetchItems(); // Revert on error
      }
    },
    [supabase, fetchItems]
  );

  const deleteItem = useCallback(
    async (itemId: string) => {
      setItems((prev) => prev.filter((i) => i.id !== itemId));

      const { error } = await supabase
        .from("list_items")
        .delete()
        .eq("id", itemId);

      if (error) {
        console.error("Failed to delete item:", error);
        fetchItems();
      }
    },
    [supabase, fetchItems]
  );

  const updateItemText = useCallback(
    async (itemId: string, text: string) => {
      const { error } = await supabase
        .from("list_items")
        .update({ text, updated_at: new Date().toISOString() })
        .eq("id", itemId);

      if (error) throw error;
    },
    [supabase]
  );

  return { items, loading, addItem, toggleItem, deleteItem, updateItemText, refetch: fetchItems };
}
