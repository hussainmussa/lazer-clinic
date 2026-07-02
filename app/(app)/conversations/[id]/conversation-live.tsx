"use client";

import { useEffect, useRef } from "react";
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
  highlightId,
}: {
  conversationId: string;
  lastMessageId: string | null;
  /** A message to scroll to and briefly flash (from /notifications deep-links). */
  highlightId?: string | null;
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

  // Deep-link from /notifications: scroll to the message and flash it once.
  useEffect(() => {
    if (!highlightId) return;
    const el = document.getElementById(`msg-${highlightId}`);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    el.classList.add("animate-highlight");
    const timer = setTimeout(() => el.classList.remove("animate-highlight"), 1400);
    return () => clearTimeout(timer);
  }, [highlightId]);

  // Auto-scroll to the newest message. Skip the very first run when we're
  // deep-linking to a specific message, so the highlight scroll isn't overridden.
  const skipInitialScroll = useRef(Boolean(highlightId));
  useEffect(() => {
    if (skipInitialScroll.current) {
      skipInitialScroll.current = false;
      return;
    }
    document
      .getElementById("conversation-bottom")
      ?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [lastMessageId]);

  return null;
}
