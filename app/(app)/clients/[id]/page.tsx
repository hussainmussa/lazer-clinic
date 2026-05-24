import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import {
  ArrowLeft,
  CalendarDays,
  Droplet,
  Languages,
  MessageSquare,
  Phone,
  type LucideIcon,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  appointmentStatusStyle,
  clientStatusStyle,
  conversationStatusStyle,
} from "@/lib/status-styles";
import { formatDate, formatDateTime, initials } from "@/lib/format";
import { cn } from "@/lib/utils";
import type {
  Appointment,
  Client,
  Conversation,
  Locale,
  Treatment,
} from "@/types/database";
import { EditProfileDialog } from "./edit-profile-dialog";
import { NoteForm } from "./note-form";

export const dynamic = "force-dynamic";

type ConversationRow = Pick<
  Conversation,
  "id" | "status" | "updated_at" | "created_at"
>;

type AppointmentRow = Pick<
  Appointment,
  "id" | "status" | "scheduled_at" | "duration_min"
> & {
  treatment: Pick<Treatment, "name_en" | "name_he" | "name_ar"> | null;
};

function Field({
  icon: Icon,
  label,
  value,
  ltr,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  ltr?: boolean;
}) {
  return (
    <div className="space-y-0.5">
      <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Icon className="size-3.5" />
        {label}
      </dt>
      <dd className="text-sm" dir={ltr ? "ltr" : undefined}>
        {value}
      </dd>
    </div>
  );
}

export default async function ClientDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const t = await getTranslations("clientDetail");
  const tcl = await getTranslations("clients");
  const tc = await getTranslations("common");
  const tl = await getTranslations("languages");
  const tConv = await getTranslations("conversation");
  const tAppt = await getTranslations("appointments");
  const locale = (await getLocale()) as Locale;

  const { data: client } = await supabase
    .from("clients")
    .select("*")
    .eq("id", id)
    .single<Client>();

  if (!client) notFound();

  const [conversationsRes, appointmentsRes] = await Promise.all([
    supabase
      .from("conversations")
      .select("id, status, updated_at, created_at")
      .eq("client_id", id)
      .order("updated_at", { ascending: false })
      .returns<ConversationRow[]>(),
    supabase
      .from("appointments")
      .select(
        "id, status, scheduled_at, duration_min, treatment:treatments(name_en, name_he, name_ar)",
      )
      .eq("client_id", id)
      .order("scheduled_at", { ascending: false })
      .returns<AppointmentRow[]>(),
  ]);

  const conversations = conversationsRes.data ?? [];
  const appointments = appointmentsRes.data ?? [];
  const notes = client.notes?.split("\n").filter(Boolean) ?? [];
  const displayName = client.name ?? tcl("title");

  return (
    <div className="space-y-6">
      <Button
        variant="ghost"
        size="sm"
        className="-ms-2 w-fit text-muted-foreground"
        render={<Link href="/clients" />}
      >
        <ArrowLeft className="rtl:rotate-180" />
        {tc("back")}
      </Button>

      <PageHeader
        title={displayName}
        description={t("memberSince", {
          date: formatDate(client.created_at, locale),
        })}
      >
        <Badge className={cn("h-6", clientStatusStyle[client.status])}>
          {tcl(`status.${client.status}`)}
        </Badge>
        <EditProfileDialog client={client} />
      </PageHeader>

      <Tabs defaultValue="profile">
        <TabsList>
          <TabsTrigger value="profile">{t("profile")}</TabsTrigger>
          <TabsTrigger value="conversations">{t("conversations")}</TabsTrigger>
          <TabsTrigger value="appointments">{t("appointments")}</TabsTrigger>
        </TabsList>

        {/* Profile */}
        <TabsContent value="profile" className="space-y-4">
          <Card>
            <CardContent className="flex items-start gap-4 pt-6">
              <Avatar size="lg">
                <AvatarFallback>{initials(displayName)}</AvatarFallback>
              </Avatar>
              <dl className="grid flex-1 gap-x-6 gap-y-3 sm:grid-cols-2">
                <Field icon={Phone} label={t("phone")} value={client.phone} ltr />
                <Field
                  icon={Languages}
                  label={t("preferredLanguage")}
                  value={
                    client.preferred_language
                      ? tl(client.preferred_language)
                      : tc("none")
                  }
                />
                <Field
                  icon={Droplet}
                  label={t("fitzpatrickType")}
                  value={client.fitzpatrick_type ?? tc("none")}
                />
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t("notes")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <NoteForm clientId={client.id} />
              {notes.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t("noNotes")}</p>
              ) : (
                <ul className="space-y-2">
                  {notes.map((line, i) => (
                    <li
                      key={i}
                      className="rounded-lg bg-muted/50 px-3 py-2 text-sm whitespace-pre-wrap"
                    >
                      {line}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Conversations */}
        <TabsContent value="conversations">
          <Card>
            <CardContent className="pt-6">
              {conversations.length === 0 ? (
                <EmptyState
                  icon={MessageSquare}
                  title={t("noConversations")}
                  className="border-0 py-6"
                />
              ) : (
                <ul className="divide-y">
                  {conversations.map((c) => (
                    <li key={c.id}>
                      <Link
                        href={`/conversations/${c.id}`}
                        className="-mx-2 flex items-center justify-between gap-3 rounded-lg px-2 py-3 transition-colors hover:bg-muted/60"
                      >
                        <Badge className={cn(conversationStatusStyle[c.status])}>
                          {tConv(`status.${c.status}`)}
                        </Badge>
                        <span className="text-xs text-muted-foreground">
                          {t("lastMessage", {
                            date: formatDateTime(c.updated_at, locale),
                          })}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Appointments */}
        <TabsContent value="appointments">
          <Card>
            <CardContent className="pt-6">
              {appointments.length === 0 ? (
                <EmptyState
                  icon={CalendarDays}
                  title={t("noAppointments")}
                  className="border-0 py-6"
                />
              ) : (
                <ul className="divide-y">
                  {appointments.map((a) => (
                    <li
                      key={a.id}
                      className="flex items-center justify-between gap-3 py-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">
                          {a.treatment?.[`name_${locale}`] ?? tc("none")}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {formatDateTime(a.scheduled_at, locale)} ·{" "}
                          {a.duration_min} {tc("minutes")}
                        </p>
                      </div>
                      <Badge className={cn(appointmentStatusStyle[a.status])}>
                        {tAppt(`status.${a.status}`)}
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
