"use client";

import { useState } from "react";
import { ListChecks, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { PageHeader } from "@/components/shared/page-header";
import { ListCard } from "@/components/lists/list-card";
import { EmptyState } from "@/components/shared/empty-state";
import { ListsSkeleton } from "@/components/shared/skeletons";
import { SwipeToDelete } from "@/components/shared/swipe-to-delete";
import { useLists } from "@/lib/hooks/use-lists";

export default function ListsPage() {
  const { lists, loading, createList, deleteList } = useLists();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newType, setNewType] = useState<"shopping" | "todo">("todo");
  const [creating, setCreating] = useState(false);

  const handleCreate = async () => {
    if (!newName.trim()) return;
    setCreating(true);
    try {
      await createList(newName.trim(), newType);
      setNewName("");
      setNewType("todo");
      setDialogOpen(false);
    } catch (error) {
      console.error("Failed to create list:", error);
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="flex flex-col gap-6 p-4 pb-24">
      <PageHeader
        title="Lists"
        action={
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setDialogOpen(true)}
          >
            <Plus className="h-5 w-5" />
          </Button>
        }
      />

      {loading ? (
        <ListsSkeleton />
      ) : lists.length === 0 ? (
        <EmptyState
          icon={ListChecks}
          title="No lists yet"
          description="Create a shopping or to-do list to get started."
          action={{ label: "New List", onClick: () => setDialogOpen(true) }}
        />
      ) : (
        <div className="flex flex-col gap-2">
          {lists.map((list) => (
            <SwipeToDelete key={list.id} onDelete={() => deleteList(list.id)}>
              <ListCard list={list} />
            </SwipeToDelete>
          ))}
        </div>
      )}

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New List</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="list-name">Name</Label>
              <Input
                id="list-name"
                placeholder="e.g. Groceries"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleCreate();
                }}
                autoFocus
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="list-type">Type</Label>
              <Select value={newType} onValueChange={(v) => setNewType(v as "shopping" | "todo")}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todo">To-do</SelectItem>
                  <SelectItem value="shopping">Shopping</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreate} disabled={!newName.trim() || creating}>
              {creating ? "Creating..." : "Create"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
