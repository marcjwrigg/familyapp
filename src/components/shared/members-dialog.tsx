"use client";

import { useState } from "react";
import { ArrowLeft, X } from "lucide-react";
import { UserAvatar } from "@/components/shared/avatar";
import { MemberPicker } from "@/components/shared/member-picker";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { MemberRow } from "@/lib/hooks/use-members";

interface MembersDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  members: MemberRow[];
  currentUserId: string | null;
  isOwner: boolean;
  loading: boolean;
  onAddMembers: (userIds: string[]) => Promise<void>;
  onRemoveMember: (userId: string) => Promise<void>;
  onUpdateRole?: (userId: string, newRole: string) => Promise<void>;
  availableRoles?: string[];
  title?: string;
}

export function MembersDialog({
  open,
  onOpenChange,
  members,
  currentUserId,
  isOwner,
  loading,
  onAddMembers,
  onRemoveMember,
  onUpdateRole,
  availableRoles = [],
  title = "Members",
}: MembersDialogProps) {
  const [mode, setMode] = useState<"list" | "add">("list");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  function handleOpenChange(value: boolean) {
    if (!value) {
      setMode("list");
      setSelectedIds([]);
    }
    onOpenChange(value);
  }

  async function handleAdd() {
    if (selectedIds.length === 0) return;
    setSaving(true);
    await onAddMembers(selectedIds);
    setSaving(false);
    setSelectedIds([]);
    setMode("list");
  }

  async function handleRemove(userId: string) {
    await onRemoveMember(userId);
  }

  async function handleRoleChange(userId: string, newRole: string) {
    if (onUpdateRole) {
      await onUpdateRole(userId, newRole);
    }
  }

  const excludeIds = members.map((m) => m.user_id);

  if (mode === "add") {
    return (
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => {
                  setMode("list");
                  setSelectedIds([]);
                }}
              >
                <ArrowLeft className="h-4 w-4" />
              </Button>
              Add Members
            </DialogTitle>
          </DialogHeader>
          <MemberPicker
            selectedIds={selectedIds}
            onSelectionChange={setSelectedIds}
            excludeIds={excludeIds}
          />
          <Button onClick={handleAdd} disabled={selectedIds.length === 0 || saving}>
            {saving ? "Adding..." : `Add ${selectedIds.length > 0 ? `(${selectedIds.length})` : ""}`}
          </Button>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {title} ({members.length})
          </DialogTitle>
        </DialogHeader>

        {loading ? (
          <p className="text-sm text-muted-foreground py-4 text-center">
            Loading members...
          </p>
        ) : (
          <ul className="flex flex-col gap-1">
            {members.map((member) => {
              const isSelf = member.user_id === currentUserId;
              const canRemove = isOwner && !isSelf;
              const canChangeRole =
                isOwner && !isSelf && onUpdateRole && availableRoles.length > 0;

              return (
                <li
                  key={member.user_id}
                  className="flex items-center gap-3 rounded-lg px-3 py-2.5"
                >
                  <UserAvatar
                    src={member.profile.avatar_url}
                    name={member.profile.display_name}
                    size="sm"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">
                      {member.profile.display_name}
                      {isSelf && (
                        <span className="text-muted-foreground font-normal">
                          {" "}
                          (you)
                        </span>
                      )}
                    </p>
                  </div>
                  {canChangeRole ? (
                    <select
                      value={member.role}
                      onChange={(e) =>
                        handleRoleChange(member.user_id, e.target.value)
                      }
                      className="text-xs bg-transparent border border-border rounded px-1.5 py-0.5 text-muted-foreground"
                    >
                      {availableRoles.map((role) => (
                        <option key={role} value={role}>
                          {role}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className="text-xs text-muted-foreground capitalize">
                      {member.role}
                    </span>
                  )}
                  {canRemove && (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => handleRemove(member.user_id)}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        {isOwner && (
          <Button variant="outline" onClick={() => setMode("add")}>
            Add Members
          </Button>
        )}
      </DialogContent>
    </Dialog>
  );
}
