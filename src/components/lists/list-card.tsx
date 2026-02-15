"use client";

import Link from "next/link";
import { ListChecks, ShoppingCart } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import type { List } from "@/lib/supabase/types";

interface ListCardProps {
  list: List & { itemCount: number; completedCount: number };
}

export function ListCard({ list }: ListCardProps) {
  const Icon = list.type === "shopping" ? ShoppingCart : ListChecks;
  const fraction = list.itemCount > 0
    ? `${list.completedCount}/${list.itemCount}`
    : "Empty";

  return (
    <Link href={`/lists/${list.id}`}>
      <Card className="cursor-pointer transition-colors hover:bg-accent">
        <CardContent className="flex items-center gap-3 p-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
            <Icon className="h-5 w-5 text-primary" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{list.name}</p>
            <p className="text-xs text-muted-foreground">
              {list.type === "shopping" ? "Shopping" : "To-do"} &middot; {fraction}
            </p>
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
