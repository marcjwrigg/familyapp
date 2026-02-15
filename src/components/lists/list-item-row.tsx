"use client";

import { Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { SwipeToDelete } from "@/components/shared/swipe-to-delete";
import type { ListItem } from "@/lib/supabase/types";

interface ListItemRowProps {
  item: ListItem;
  onToggle: (id: string, completed: boolean) => void;
  onDelete: (id: string) => void;
}

export function ListItemRow({ item, onToggle, onDelete }: ListItemRowProps) {
  return (
    <SwipeToDelete onDelete={() => onDelete(item.id)}>
      <div className="flex items-center gap-3 px-4 py-3 bg-background">
        <input
          type="checkbox"
          checked={item.completed}
          onChange={() => onToggle(item.id, !item.completed)}
          className="h-5 w-5 rounded border-input accent-primary flex-shrink-0"
        />
        <span
          className={cn(
            "text-sm flex-1 min-w-0",
            item.completed && "line-through text-muted-foreground"
          )}
        >
          {item.text}
        </span>
      </div>
    </SwipeToDelete>
  );
}
