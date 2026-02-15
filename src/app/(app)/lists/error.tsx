"use client";

import { useEffect } from "react";
import { ListChecks } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function ListsError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Lists error:", error);
  }, [error]);

  return (
    <div className="flex flex-col items-center justify-center gap-4 py-20 px-4 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-destructive/10">
        <ListChecks className="h-8 w-8 text-destructive" />
      </div>
      <h2 className="text-lg font-semibold">Something went wrong</h2>
      <p className="text-sm text-muted-foreground max-w-xs">
        Failed to load lists. Please try again.
      </p>
      <div className="flex gap-2">
        <Button variant="outline" onClick={() => (window.location.href = "/lists")}>
          Go Home
        </Button>
        <Button onClick={reset}>Try Again</Button>
      </div>
    </div>
  );
}
