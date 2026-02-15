"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  MessageCircle,
  Image,
  ListChecks,
  CalendarDays,
  MoreHorizontal,
  FileText,
  Settings,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

const tabs = [
  { label: "Chats", href: "/chats", icon: MessageCircle },
  { label: "Albums", href: "/albums", icon: Image },
  { label: "Lists", href: "/lists", icon: ListChecks },
  { label: "Calendar", href: "/calendar", icon: CalendarDays },
] as const;

const moreItems = [
  { label: "Documents", href: "/documents", icon: FileText },
  { label: "Settings", href: "/settings", icon: Settings },
] as const;

function useUnreadCount(pathname: string) {
  const [count, setCount] = useState(0);

  // Refetch on mount, on navigation (pathname change), and on new messages
  useEffect(() => {
    const supabase = createClient();
    let cancelled = false;

    async function fetchUnread() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user || cancelled) return;

      // Get all chat memberships with last_read_at
      const { data: memberships } = await supabase
        .from("chat_members")
        .select("chat_id, last_read_at")
        .eq("user_id", user.id);

      if (cancelled) return;

      if (!memberships || memberships.length === 0) {
        setCount(0);
        return;
      }

      let total = 0;
      for (const m of memberships) {
        if (!m.last_read_at) continue;
        const { count: unread } = await supabase
          .from("messages")
          .select("*", { count: "exact", head: true })
          .eq("chat_id", m.chat_id)
          .gt("created_at", m.last_read_at)
          .neq("sender_id", user.id);
        if (cancelled) return;
        total += unread ?? 0;
      }

      setCount(total);
    }

    fetchUnread();

    // Subscribe to new messages only
    const channel = supabase
      .channel("unread-messages")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages" },
        () => {
          fetchUnread();
        }
      )
      .subscribe();

    return () => {
      cancelled = true;
      supabase.removeChannel(channel);
    };
  }, [pathname]);

  return count;
}

export function BottomNav() {
  const pathname = usePathname();
  const router = useRouter();
  const unreadCount = useUnreadCount(pathname);
  const [moreOpen, setMoreOpen] = useState(false);

  // Hide bottom nav on chat conversation pages (they have their own input bar)
  const isChatConversation = /^\/chats\/[^/]+$/.test(pathname);
  if (isChatConversation) return null;

  const isMoreActive = moreItems.some((item) => pathname.startsWith(item.href));

  return (
    <>
      <nav className="fixed bottom-0 left-0 right-0 z-50 border-t border-border bg-background pb-[env(safe-area-inset-bottom)]">
        <div className="flex items-center justify-around h-16">
          {tabs.map((tab) => {
            const isActive = pathname.startsWith(tab.href);
            const Icon = tab.icon;

            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={cn(
                  "flex flex-col items-center justify-center gap-0.5 flex-1 h-full text-muted-foreground transition-colors",
                  isActive && "text-primary"
                )}
              >
                <div className="relative">
                  <Icon className="h-5 w-5" />
                  {tab.href === "/chats" && unreadCount > 0 && (
                    <span className="absolute -top-1.5 -right-2.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-destructive-foreground">
                      {unreadCount > 99 ? "99+" : unreadCount}
                    </span>
                  )}
                </div>
                <span className="text-[10px] font-medium leading-tight">
                  {tab.label}
                </span>
              </Link>
            );
          })}

          {/* More tab */}
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className={cn(
              "flex flex-col items-center justify-center gap-0.5 flex-1 h-full text-muted-foreground transition-colors",
              isMoreActive && "text-primary"
            )}
          >
            <MoreHorizontal className="h-5 w-5" />
            <span className="text-[10px] font-medium leading-tight">More</span>
          </button>
        </div>
      </nav>

      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent side="bottom" className="pb-[env(safe-area-inset-bottom)]">
          <SheetHeader>
            <SheetTitle>More</SheetTitle>
          </SheetHeader>
          <div className="flex flex-col gap-1 pt-2">
            {moreItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname.startsWith(item.href);

              return (
                <button
                  key={item.href}
                  type="button"
                  onClick={() => {
                    setMoreOpen(false);
                    router.push(item.href);
                  }}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium transition-colors hover:bg-accent",
                    isActive ? "text-primary bg-accent" : "text-foreground"
                  )}
                >
                  <Icon className="h-5 w-5" />
                  {item.label}
                </button>
              );
            })}
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
