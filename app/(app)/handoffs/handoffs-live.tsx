"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";

/**
 * Renders nothing. Keeps the pending-handoff queue live: refreshes the route on
 * any handoff change, and raises a toast when a brand-new escalation arrives so
 * staff notice it even if they're on another part of the page.
 */
export function HandoffsLive() {
  const router = useRouter();
  const t = useTranslations("handoffs");

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel("handoffs-inbox")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "handoffs" },
        (payload) => {
          const row = payload.new as { status?: string };
          if (row.status === "pending") toast(t("newHandoff"));
          router.refresh();
        },
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "handoffs" },
        () => router.refresh(),
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [router, t]);

  return null;
}
