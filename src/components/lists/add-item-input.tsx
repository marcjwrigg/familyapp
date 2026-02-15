"use client";

import { useState, useCallback } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface AddItemInputProps {
  onAdd: (text: string) => Promise<void>;
}

export function AddItemInput({ onAdd }: AddItemInputProps) {
  const [text, setText] = useState("");
  const [adding, setAdding] = useState(false);

  const handleAdd = useCallback(async () => {
    const trimmed = text.trim();
    if (!trimmed || adding) return;

    setAdding(true);
    try {
      await onAdd(trimmed);
      setText("");
    } catch (err) {
      console.error("Failed to add item:", err);
    } finally {
      setAdding(false);
    }
  }, [text, adding, onAdd]);

  return (
    <div className="sticky bottom-0 border-t border-border bg-background px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <div className="flex items-center gap-2">
        <Input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              handleAdd();
            }
          }}
          placeholder="Add an item..."
          disabled={adding}
          className="flex-1"
        />
        <Button
          size="icon"
          disabled={adding || !text.trim()}
          onClick={handleAdd}
          className="flex-shrink-0 rounded-full"
        >
          <Plus className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
