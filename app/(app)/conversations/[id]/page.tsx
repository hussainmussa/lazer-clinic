import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { ArrowLeft, MessageSquare } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getSessionStaff } from "@/lib/auth";
import { EmptyState } from "@/components/shared/empty-state";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { conversationStatusStyle } from "@/lib/status-styles";
import { formatTime, initials } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Client, Conversation, Locale, Message } from "@/types/database";
import { MessageComposer } from "./message-composer";
import { ReturnToBotButton } from "./return-to-bot-button";
import { ConversationLive } from "./conversation-live";

export const dynamic = "force-dynamic";

type ConversationDetail = Pick<
  Conversation,
  "id" | "client_id" | "status" | "updated_at" | "created_at"
> & {
  clients: Pick<Client, "name" | "phone"> | null;
};

type MessageRow = Pick<
  Message,
  "id" | "role" | "content" | "media_url" | "staff_id" | "created_at"
>;

const bubbleStyle: Record<Message["role"], string> = {
  client: "bg-muted text-foreground rounded-es-sm",
  bot: "bg-violet-100 text-violet-900 rounded-ee-sm",
  staff: "bg-primary text-primary-foreground rounded-ee-sm",
};

export default async function ConversationPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ highlight?: string }>;
}) {
  const { id } = await params;
  const { highlight } = await searchParams;
  const supabase = await createClient();
  const t = await getTranslations("conversation");
  const tc = await getTranslations("common");
  const locale = (await getLocale()) as Locale;
  const me = await getSessionStaff();

  const { data: conversation } = await supabase
    .from("conversations")
    .select(
      "id, client_id, status, updated_at, created_at, clients(name, phone)",
    )
    .eq("id", id)
    .single<ConversationDetail>();

  if (!conversation) notFound();

  const { data: messageData } = await supabase
    .from("messages")
    .select("id, role, content, media_url, staff_id, created_at")
    .eq("conversation_id", id)
    .order("created_at", { ascending: true })
    .returns<MessageRow[]>();

  const messages = messageData ?? [];

  // messages has no FK to staff, so resolve author names with a separate read.
  const staffIds = [
    ...new Set(
      messages
        .filter((m) => m.role === "staff" && m.staff_id)
        .map((m) => m.staff_id as string),
    ),
  ];
  let staffNames: Record<string, string> = {};
  if (staffIds.length > 0) {
    const { data: staffRows } = await supabase
      .from("staff")
      .select("id, full_name")
      .in("id", staffIds)
      .returns<{ id: string; full_name: string }[]>();
    staffNames = Object.fromEntries(
      (staffRows ?? []).map((s) => [s.id, s.full_name]),
    );
  }

  const clientName = conversation.clients?.name ?? t("client");
  const phone = conversation.clients?.phone;

  function authorLabel(m: MessageRow): string {
    if (m.role === "client") return clientName;
    if (m.role === "bot") return t("bot");
    if (m.staff_id && m.staff_id === me?.id) return t("you");
    const name = (m.staff_id && staffNames[m.staff_id]) || "—";
    return t("staffLabel", { name });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="sticky top-0 z-20 -mx-4 flex items-center justify-between gap-3 border-b bg-background/95 px-4 py-2 backdrop-blur supports-backdrop-filter:bg-background/80 sm:-mx-6 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <Button
            variant="ghost"
            size="icon-sm"
            className="text-muted-foreground"
            aria-label={tc("back")}
            render={<Link href="/handoffs" />}
          >
            <ArrowLeft className="rtl:rotate-180" />
          </Button>
          <Avatar>
            <AvatarFallback>{initials(clientName)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <Link
              href={`/clients/${conversation.client_id}`}
              className="block truncate font-semibold hover:underline"
            >
              {clientName}
            </Link>
            {phone ? (
              <p className="truncate text-xs text-muted-foreground" dir="ltr">
                {phone}
              </p>
            ) : null}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Badge className={cn("h-6", conversationStatusStyle[conversation.status])}>
            {t(`status.${conversation.status}`)}
          </Badge>
          {conversation.status === "human_active" ? (
            <ReturnToBotButton conversationId={id} />
          ) : null}
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-3">
        {messages.length === 0 ? (
          <EmptyState
            icon={MessageSquare}
            title={t("empty")}
            className="my-8"
          />
        ) : (
          messages.map((m) => {
            const clinicSide = m.role !== "client";
            // Hide the "[photo]" placeholder text when we have the actual image.
            const caption = m.media_url && m.content === "[photo]" ? "" : m.content;
            return (
              <div
                key={m.id}
                id={`msg-${m.id}`}
                className={cn(
                  "flex scroll-mt-24 flex-col gap-1 rounded-lg",
                  clinicSide ? "items-end" : "items-start",
                )}
              >
                <div className="flex items-center gap-2 px-1 text-xs text-muted-foreground">
                  <span>{authorLabel(m)}</span>
                  <span className="tabular-nums">
                    {formatTime(m.created_at, locale)}
                  </span>
                </div>
                <div
                  dir="auto"
                  className={cn(
                    "max-w-[75%] rounded-2xl px-3 py-2 text-sm whitespace-pre-wrap",
                    bubbleStyle[m.role],
                  )}
                >
                  {m.media_url ? (
                    <a href={m.media_url} target="_blank" rel="noopener noreferrer">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={m.media_url}
                        alt=""
                        className="max-h-64 rounded-lg"
                      />
                    </a>
                  ) : null}
                  {caption ? (
                    <span className={m.media_url ? "mt-1 block" : undefined}>
                      {caption}
                    </span>
                  ) : null}
                </div>
              </div>
            );
          })
        )}
        <div id="conversation-bottom" />
      </div>

      <MessageComposer conversationId={id} />
      <ConversationLive
        conversationId={id}
        lastMessageId={messages.at(-1)?.id ?? null}
        highlightId={highlight ?? null}
      />
    </div>
  );
}
