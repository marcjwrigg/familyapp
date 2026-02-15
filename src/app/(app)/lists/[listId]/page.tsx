"use client";

import { use, useEffect, useState } from "react";
import { Users } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useListItems } from "@/lib/hooks/use-lists";
import { useMembers, LIST_MEMBERS_CONFIG } from "@/lib/hooks/use-members";
import { PageHeader } from "@/components/shared/page-header";
import { ListItemRow } from "@/components/lists/list-item-row";
import { AddItemInput } from "@/components/lists/add-item-input";
import { MembersDialog } from "@/components/shared/members-dialog";
import { Button } from "@/components/ui/button";
import type { List } from "@/lib/supabase/types";

export default function ListDetailPage({
  params,
}: {
  params: Promise<{ listId: string }>;
}) {
  const { listId } = use(params);
  const { items, loading, addItem, toggleItem, deleteItem } = useListItems(listId);
  const {
    members,
    currentUserId,
    isOwner,
    loading: membersLoading,
    addMembers,
    removeMember,
    updateRole,
  } = useMembers(LIST_MEMBERS_CONFIG, listId);
  const [listDetails, setListDetails] = useState<List | null>(null);
  const [membersOpen, setMembersOpen] = useState(false);

  useEffect(() => {
    async function fetchList() {
      const supabase = createClient();
      const { data } = await supabase
        .from("lists")
        .select("*")
        .eq("id", listId)
        .single();
      if (data) setListDetails(data as List);
    }
    fetchList();
  }, [listId]);

  const completedItems = items.filter((i) => i.completed);
  const pendingItems = items.filter((i) => !i.completed);

  return (
    <div className="flex flex-col h-dvh -mb-20">
      <PageHeader
        backHref="/lists"
        title={listDetails?.name ?? "List"}
        action={
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setMembersOpen(true)}
          >
            <Users className="h-5 w-5" />
          </Button>
        }
      />

      <div className="flex-1 overflow-y-auto">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <p className="text-sm text-muted-foreground">Loading...</p>
          </div>
        ) : items.length === 0 ? (
          <div className="flex items-center justify-center py-12">
            <p className="text-sm text-muted-foreground text-center">
              No items yet. Add one below!
            </p>
          </div>
        ) : (
          <div className="flex flex-col">
            {/* Pending items */}
            {pendingItems.map((item) => (
              <ListItemRow
                key={item.id}
                item={item}
                onToggle={toggleItem}
                onDelete={deleteItem}
              />
            ))}

            {/* Completed section */}
            {completedItems.length > 0 && (
              <>
                <div className="px-4 py-2 mt-2">
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                    Completed ({completedItems.length})
                  </p>
                </div>
                {completedItems.map((item) => (
                  <ListItemRow
                    key={item.id}
                    item={item}
                    onToggle={toggleItem}
                    onDelete={deleteItem}
                  />
                ))}
              </>
            )}
          </div>
        )}
      </div>

      <AddItemInput onAdd={addItem} />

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
        availableRoles={LIST_MEMBERS_CONFIG.allRoles}
      />
    </div>
  );
}
