import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { MessageSquare } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { conversationStatusStyle } from "@/lib/status-styles";
import { formatElapsed, initials } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ConversationStatus, Locale } from "@/types/database";

export const dynamic = "force-dynamic";

type Row = {
  id: string;
  status: ConversationStatus;
  updated_at: string;
  client_id: string;
  clients: { name: string | null; phone: string } | null;
};

export default async function ConversationsPage() {
  const t = await getTranslations("conversationsList");
  const tcv = await getTranslations("conversation");
  const locale = (await getLocale()) as Locale;
  const supabase = await createClient();

  const { data: convos } = await supabase
    .from("conversations")
    .select("id, status, updated_at, client_id, clients(name, phone)")
    .order("updated_at", { ascending: false })
    .limit(20)
    .returns<Row[]>();

  // Latest message per conversation, for a short preview.
  const ids = (convos ?? []).map((c) => c.id);
  const lastByConvo = new Map<string, string>();
  if (ids.length > 0) {
    const { data: msgs } = await supabase
      .from("messages")
      .select("conversation_id, content, created_at")
      .in("conversation_id", ids)
      .order("created_at", { ascending: false })
      .returns<{ conversation_id: string; content: string; created_at: string }[]>();
    for (const m of msgs ?? []) {
      if (!lastByConvo.has(m.conversation_id)) {
        lastByConvo.set(m.conversation_id, m.content);
      }
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader title={t("title")} description={t("subtitle")} />

      {(convos ?? []).length === 0 ? (
        <EmptyState icon={MessageSquare} title={t("empty")} className="my-8" />
      ) : (
        <ul className="space-y-2">
          {(convos ?? []).map((c) => {
            const name = c.clients?.name ?? c.clients?.phone ?? "—";
            const preview = lastByConvo.get(c.id) ?? "";
            return (
              <li key={c.id}>
                <Link
                  href={`/conversations/${c.id}`}
                  className="flex items-center gap-3 rounded-xl border bg-card p-3 transition-colors hover:bg-muted/40"
                >
                  <Avatar size="sm">
                    <AvatarFallback className="bg-gradient-to-br from-brand/20 to-brand-2/20 font-semibold text-foreground">
                      {initials(name)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-medium">{name}</span>
                      <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                        {formatElapsed(c.updated_at, locale)}
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center justify-between gap-2">
                      <span className="truncate text-sm text-muted-foreground" dir="auto">
                        {preview}
                      </span>
                      <Badge
                        className={cn(
                          "shrink-0",
                          conversationStatusStyle[c.status],
                        )}
                      >
                        {tcv(`status.${c.status}`)}
                      </Badge>
                    </div>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
