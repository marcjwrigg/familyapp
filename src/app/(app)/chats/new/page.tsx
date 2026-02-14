"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { PageHeader } from "@/components/shared/page-header";
import { MemberPicker } from "@/components/shared/member-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function NewChatPage() {
  const router = useRouter();
  const [isGroup, setIsGroup] = useState(false);
  const [groupName, setGroupName] = useState("");
  const [selectedMembers, setSelectedMembers] = useState<string[]>([]);
  const [creating, setCreating] = useState(false);

  async function handleCreate() {
    if (selectedMembers.length === 0) return;
    if (isGroup && !groupName.trim()) return;

    setCreating(true);

    try {
      const supabase = createClient();

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        console.error("User not authenticated");
        setCreating(false);
        return;
      }

      // Create the chat record
      const { data: chat, error: chatError } = await supabase
        .from("chats")
        .insert({
          name: isGroup ? groupName.trim() : null,
          is_group: isGroup,
          created_by: user.id,
        })
        .select()
        .single();

      if (chatError || !chat) {
        console.error("Failed to create chat:", chatError?.message);
        setCreating(false);
        return;
      }

      // Add self first
      const { error: selfError } = await supabase
        .from("chat_members")
        .insert({ chat_id: chat.id, user_id: user.id, role: "admin" as const });

      if (selfError) {
        console.error("Failed to add self:", selfError.message);
        setCreating(false);
        return;
      }

      // Then add other members
      if (selectedMembers.length > 0) {
        const { error: membersError } = await supabase
          .from("chat_members")
          .insert(
            selectedMembers.map((memberId) => ({
              chat_id: chat.id,
              user_id: memberId,
              role: "member" as const,
            })),
          );

        if (membersError) {
          console.error("Failed to add members:", membersError.message);
          setCreating(false);
          return;
        }
      }

      // Redirect to the new chat
      router.push(`/chats/${chat.id}`);
    } catch (err) {
      console.error("Unexpected error creating chat:", err);
      setCreating(false);
    }
  }

  function handleMemberSelection(ids: string[]) {
    // For 1-to-1, only allow single selection
    if (!isGroup && ids.length > 1) {
      setSelectedMembers([ids[ids.length - 1]]);
    } else {
      setSelectedMembers(ids);
    }
  }

  const canCreate =
    selectedMembers.length > 0 && (!isGroup || groupName.trim().length > 0);

  return (
    <div className="flex flex-col min-h-dvh">
      <PageHeader
        backHref="/chats"
        title="New Chat"
        action={
          <Button
            size="sm"
            onClick={handleCreate}
            disabled={!canCreate || creating}
          >
            {creating ? "Creating..." : "Create"}
          </Button>
        }
      />

      <div className="flex-1 px-4 py-4 space-y-6">
        {/* Group toggle */}
        <div className="flex items-center justify-between">
          <Label htmlFor="group-toggle" className="text-sm font-medium">
            Group Chat
          </Label>
          <button
            id="group-toggle"
            type="button"
            role="switch"
            aria-checked={isGroup}
            onClick={() => {
              setIsGroup(!isGroup);
              setSelectedMembers([]);
              setGroupName("");
            }}
            className={`
              relative inline-flex h-6 w-11 items-center rounded-full transition-colors
              ${isGroup ? "bg-primary" : "bg-muted"}
            `}
          >
            <span
              className={`
                inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform
                ${isGroup ? "translate-x-6" : "translate-x-1"}
              `}
            />
          </button>
        </div>

        {/* Group name input (only for group chats) */}
        {isGroup && (
          <div className="space-y-2">
            <Label htmlFor="group-name" className="text-sm font-medium">
              Group Name
            </Label>
            <Input
              id="group-name"
              placeholder="Enter group name..."
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
            />
          </div>
        )}

        {/* Member picker */}
        <div className="space-y-2">
          <Label className="text-sm font-medium">
            {isGroup ? "Add Members" : "Select a Person"}
          </Label>
          <MemberPicker
            selectedIds={selectedMembers}
            onSelectionChange={handleMemberSelection}
          />
        </div>
      </div>
    </div>
  );
}
