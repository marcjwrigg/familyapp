import { createClient } from "npm:@supabase/supabase-js@2";
import webpush from "npm:web-push@3";

const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
const supabaseServiceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const vapidPublicKey = Deno.env.get("VAPID_PUBLIC_KEY")!;
const vapidPrivateKey = Deno.env.get("VAPID_PRIVATE_KEY")!;
const vapidSubject = Deno.env.get("VAPID_SUBJECT")!;

webpush.setVapidDetails(vapidSubject, vapidPublicKey, vapidPrivateKey);

const STALENESS_MS = 2 * 60 * 1000; // 2 minutes

Deno.serve(async (req) => {
  try {
    const { message_id, chat_id, sender_id, content, type } = await req.json();

    const supabase = createClient(supabaseUrl, supabaseServiceRoleKey);

    // Get sender profile and chat details in parallel
    const [senderResult, chatResult] = await Promise.all([
      supabase
        .from("profiles")
        .select("display_name, avatar_url")
        .eq("id", sender_id)
        .single(),
      supabase
        .from("chats")
        .select("name, is_group")
        .eq("id", chat_id)
        .single(),
    ]);

    const sender = senderResult.data;
    const chat = chatResult.data;
    if (!sender || !chat) {
      return new Response(JSON.stringify({ error: "Sender or chat not found" }), {
        status: 404,
      });
    }

    // Get all chat members except the sender
    const { data: members } = await supabase
      .from("chat_members")
      .select("user_id")
      .eq("chat_id", chat_id)
      .neq("user_id", sender_id);

    if (!members || members.length === 0) {
      return new Response(JSON.stringify({ sent: 0 }), { status: 200 });
    }

    const memberIds = members.map((m: { user_id: string }) => m.user_id);

    // Exclude users currently viewing this chat (with staleness check)
    const cutoff = new Date(Date.now() - STALENESS_MS).toISOString();
    const { data: activeUsers } = await supabase
      .from("user_active_chats")
      .select("user_id")
      .eq("chat_id", chat_id)
      .in("user_id", memberIds)
      .gte("updated_at", cutoff);

    const activeUserIds = new Set(
      (activeUsers ?? []).map((a: { user_id: string }) => a.user_id)
    );
    const targetUserIds = memberIds.filter(
      (id: string) => !activeUserIds.has(id)
    );

    if (targetUserIds.length === 0) {
      return new Response(JSON.stringify({ sent: 0 }), { status: 200 });
    }

    // Get push subscriptions with chat notifications enabled
    const { data: subscriptions } = await supabase
      .from("push_subscriptions")
      .select("*")
      .in("user_id", targetUserIds)
      .eq("notify_chat", true);

    if (!subscriptions || subscriptions.length === 0) {
      return new Response(JSON.stringify({ sent: 0 }), { status: 200 });
    }

    // Build notification payload
    const title = chat.is_group
      ? chat.name || "Group Chat"
      : sender.display_name || "New Message";

    let body: string;
    if (type === "image") {
      body = chat.is_group
        ? `${sender.display_name}: Sent a photo`
        : "Sent a photo";
    } else if (type === "file") {
      body = chat.is_group
        ? `${sender.display_name}: Sent a file`
        : "Sent a file";
    } else {
      body = chat.is_group
        ? `${sender.display_name}: ${content}`
        : content || "";
    }

    const payload = JSON.stringify({
      title,
      body,
      icon: "/icons/icon-192x192.png",
      tag: `chat-${chat_id}`,
      data: {
        url: `/chats/${chat_id}`,
      },
    });

    // Send push notifications and track stale subscriptions
    const staleIds: string[] = [];

    await Promise.allSettled(
      subscriptions.map(async (sub: {
        id: string;
        endpoint: string;
        p256dh: string;
        auth: string;
      }) => {
        try {
          await webpush.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: {
                p256dh: sub.p256dh,
                auth: sub.auth,
              },
            },
            payload
          );
        } catch (err: unknown) {
          const error = err as { statusCode?: number };
          if (error.statusCode === 410 || error.statusCode === 404) {
            staleIds.push(sub.id);
          }
          console.error(
            `Push failed for ${sub.endpoint}:`,
            error
          );
        }
      })
    );

    // Clean up stale subscriptions
    if (staleIds.length > 0) {
      await supabase
        .from("push_subscriptions")
        .delete()
        .in("id", staleIds);
    }

    return new Response(
      JSON.stringify({
        sent: subscriptions.length - staleIds.length,
        cleaned: staleIds.length,
      }),
      { status: 200 }
    );
  } catch (err) {
    console.error("Push notification error:", err);
    return new Response(JSON.stringify({ error: "Internal error" }), {
      status: 500,
    });
  }
});
