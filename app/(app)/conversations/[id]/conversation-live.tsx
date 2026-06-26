"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

/**
 * Renders nothing. Keeps the server-rendered thread fresh by (1) subscribing to
 * realtime inserts/updates for this conversation and refreshing the route, and
 * (2) scrolling to the newest message whenever it changes. Names and styling
 * stay resolved on the server — this only triggers a refetch.
 */
export function ConversationLive({
  conversationId,
  lastMessageId,
}: {
  conversationId: string;
  lastMessageId: string | null;
}) {
  const router = useRouter();

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel(`conversation:${conversationId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `conversation_id=eq.${conversationId}`,
        },
        () => router.refresh(),
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "conversations",
          filter: `id=eq.${conversationId}`,
        },
        () => router.refresh(),
      )
      .subscribe();

    // Polling fallback: realtime can silently miss events (RLS / dropped socket),
    // which left staff not seeing new messages during a human takeover. A light
    // poll while the tab is visible keeps the thread current regardless.
    const poll = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, 7000);

    return () => {
      supabase.removeChannel(channel);
      clearInterval(poll);
    };
  }, [conversationId, router]);

  useEffect(() => {
    document
      .getElementById("conversation-bottom")
      ?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [lastMessageId]);

  return null;
}
