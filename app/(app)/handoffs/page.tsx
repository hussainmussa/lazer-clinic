import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { ArrowRight, Inbox } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { priorityStyle } from "@/lib/status-styles";
import { formatElapsed } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Client, Handoff, Locale, Priority } from "@/types/database";
import { HandoffsLive } from "./handoffs-live";

export const dynamic = "force-dynamic";

type HandoffRow = Pick<
  Handoff,
  "id" | "conversation_id" | "priority" | "reason" | "summary" | "created_at"
> & {
  // handoffs has no client_id — the client is reached via the conversation.
  conversations: {
    clients: Pick<Client, "name" | "phone"> | null;
  } | null;
};

const priorityRank: Record<Priority, number> = {
  urgent: 0,
  high: 1,
  normal: 2,
  low: 3,
};

export default async function HandoffsPage() {
  const supabase = await createClient();
  const t = await getTranslations("handoffs");
  const locale = (await getLocale()) as Locale;

  const { data } = await supabase
    .from("handoffs")
    .select(
      "id, conversation_id, priority, reason, summary, created_at, conversations(clients(name, phone))",
    )
    .eq("status", "pending")
    .order("created_at", { ascending: true })
    .returns<HandoffRow[]>();

  // Highest priority first, then oldest-waiting first within each tier.
  const handoffs = (data ?? []).sort(
    (a, b) => priorityRank[a.priority] - priorityRank[b.priority],
  );

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={t("subtitle")} />

      {handoffs.length === 0 ? (
        <EmptyState icon={Inbox} title={t("empty")} />
      ) : (
        <ul className="space-y-3">
          {handoffs.map((h) => (
            <li key={h.id}>
              <div className="flex items-start justify-between gap-4 rounded-xl border p-4 transition-colors hover:bg-muted/40">
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge className={cn(priorityStyle[h.priority])}>
                      {t(`priority.${h.priority}`)}
                    </Badge>
                    <span className="truncate font-medium">
                      {h.conversations?.clients?.name ?? t("title")}
                    </span>
                    {h.conversations?.clients?.phone ? (
                      <span
                        className="truncate text-xs text-muted-foreground"
                        dir="ltr"
                      >
                        {h.conversations.clients.phone}
                      </span>
                    ) : null}
                  </div>
                  {h.reason || h.summary ? (
                    <p className="line-clamp-2 text-sm text-muted-foreground">
                      {h.reason ?? h.summary}
                    </p>
                  ) : null}
                  <p className="text-xs text-muted-foreground">
                    {t("waiting", { time: formatElapsed(h.created_at, locale) })}
                  </p>
                </div>
                <Button
                  size="sm"
                  className="shrink-0"
                  render={<Link href={`/conversations/${h.conversation_id}`} />}
                >
                  {t("open")}
                  <ArrowRight className="size-4 rtl:rotate-180" />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <HandoffsLive />
    </div>
  );
}
