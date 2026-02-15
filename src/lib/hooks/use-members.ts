"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Profile } from "@/lib/supabase/types";

export type EntityConfig = {
  table: string;
  entityIdColumn: string;
  roleColumn: string;
  defaultRole: string;
  ownerRoles: string[];
  allRoles: string[];
};

export const ALBUM_MEMBERS_CONFIG: EntityConfig = {
  table: "album_members",
  entityIdColumn: "album_id",
  roleColumn: "role",
  defaultRole: "editor",
  ownerRoles: ["owner"],
  allRoles: ["owner", "editor", "viewer"],
};

export const CHAT_MEMBERS_CONFIG: EntityConfig = {
  table: "chat_members",
  entityIdColumn: "chat_id",
  roleColumn: "role",
  defaultRole: "member",
  ownerRoles: ["admin"],
  allRoles: ["admin", "member"],
};

export const CALENDAR_MEMBERS_CONFIG: EntityConfig = {
  table: "calendar_members",
  entityIdColumn: "calendar_id",
  roleColumn: "role",
  defaultRole: "editor",
  ownerRoles: ["owner"],
  allRoles: ["owner", "editor", "viewer"],
};

export const LIST_MEMBERS_CONFIG: EntityConfig = {
  table: "list_members",
  entityIdColumn: "list_id",
  roleColumn: "role",
  defaultRole: "editor",
  ownerRoles: ["owner"],
  allRoles: ["owner", "editor", "viewer"],
};

export type MemberRow = {
  user_id: string;
  role: string;
  profile: Profile;
};

export function useMembers(config: EntityConfig, entityId: string) {
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchMembers = useCallback(async () => {
    const supabase = createClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) setCurrentUserId(user.id);

    const { data, error } = await supabase
      .from(config.table)
      .select(`*, profile:profiles!user_id(*)`)
      .eq(config.entityIdColumn, entityId);

    if (error) {
      console.error(`Failed to fetch members from ${config.table}:`, error.message);
      setLoading(false);
      return;
    }

    setMembers((data ?? []) as MemberRow[]);
    setLoading(false);
  }, [config.table, config.entityIdColumn, entityId]);

  useEffect(() => {
    fetchMembers();
  }, [fetchMembers]);

  const isOwner =
    currentUserId != null &&
    members.some(
      (m) =>
        m.user_id === currentUserId &&
        config.ownerRoles.includes(m.role),
    );

  const addMembers = useCallback(
    async (userIds: string[]) => {
      if (userIds.length === 0) return;
      const supabase = createClient();

      const rows = userIds.map((uid) => ({
        [config.entityIdColumn]: entityId,
        user_id: uid,
        [config.roleColumn]: config.defaultRole,
      }));

      const { error } = await supabase
        .from(config.table)
        .upsert(rows, { onConflict: `${config.entityIdColumn},user_id` });

      if (error) {
        console.error("Failed to add members:", error.message);
        return;
      }

      await fetchMembers();
    },
    [config, entityId, fetchMembers],
  );

  const removeMember = useCallback(
    async (userId: string) => {
      const supabase = createClient();

      const { error } = await supabase
        .from(config.table)
        .delete()
        .eq(config.entityIdColumn, entityId)
        .eq("user_id", userId);

      if (error) {
        console.error("Failed to remove member:", error.message);
        return;
      }

      await fetchMembers();
    },
    [config.table, config.entityIdColumn, entityId, fetchMembers],
  );

  const updateRole = useCallback(
    async (userId: string, newRole: string) => {
      const supabase = createClient();

      const { error } = await supabase
        .from(config.table)
        .update({ [config.roleColumn]: newRole })
        .eq(config.entityIdColumn, entityId)
        .eq("user_id", userId);

      if (error) {
        console.error("Failed to update role:", error.message);
        return;
      }

      await fetchMembers();
    },
    [config.table, config.roleColumn, config.entityIdColumn, entityId, fetchMembers],
  );

  return { members, currentUserId, isOwner, loading, addMembers, removeMember, updateRole };
}
