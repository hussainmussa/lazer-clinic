import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import {
  ArrowLeft,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  Droplet,
  HeartPulse,
  Languages,
  MessageSquare,
  Phone,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { can } from "@/lib/rbac";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  clientStatusStyle,
  conversationStatusStyle,
} from "@/lib/status-styles";
import { formatDate, formatDateTime, initials } from "@/lib/format";
import { cn } from "@/lib/utils";
import type {
  Appointment,
  Client,
  Conversation,
  FollowUp,
  Locale,
  SessionNote,
  Treatment,
  TreatmentCourse,
} from "@/types/database";
import { getSessionStaff } from "@/lib/auth";
import { EditProfileDialog } from "./edit-profile-dialog";
import { DeleteClientButton } from "./delete-client-button";
import { NoteForm } from "./note-form";
import { ClientHandling } from "./client-handling";
import { SessionHistory, type SessionRow } from "./session-history";

export const dynamic = "force-dynamic";

type ConversationRow = Pick<
  Conversation,
  "id" | "status" | "updated_at" | "created_at"
>;

type AppointmentRow = Pick<
  Appointment,
  "id" | "status" | "scheduled_at" | "duration_min" | "treatment_id"
> & {
  treatment: Pick<
    Treatment,
    "name_en" | "name_he" | "name_ar" | "prep_instructions"
  > | null;
};

type CourseQueryRow = TreatmentCourse & {
  treatment: Pick<Treatment, "name_en" | "name_he" | "name_ar"> | null;
};
type TreatmentOption = Pick<Treatment, "id" | "name_en" | "name_he" | "name_ar">;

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

function SummaryTile({
  icon: Icon,
  label,
  value,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
}) {
  return (
    <Card>
      <CardContent className="flex items-center gap-3 pt-6">
        <div className="bg-brand-gradient flex size-10 shrink-0 items-center justify-center rounded-xl text-white shadow-md">
          <Icon className="size-5" />
        </div>
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">{label}</p>
          <p className="truncate text-sm font-semibold tabular-nums">{value}</p>
        </div>
      </CardContent>
    </Card>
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
  const th = await getTranslations("handling");
  const tcl = await getTranslations("clients");
  const tc = await getTranslations("common");
  const tl = await getTranslations("languages");
  const tConv = await getTranslations("conversation");
  const locale = (await getLocale()) as Locale;

  const { data: client } = await supabase
    .from("clients")
    .select("*")
    .eq("id", id)
    .single<Client>();

  if (!client) notFound();

  const [
    conversationsRes,
    appointmentsRes,
    staffRes,
    treatmentsRes,
    coursesRes,
    followUpsRes,
  ] = await Promise.all([
    supabase
      .from("conversations")
      .select("id, status, updated_at, created_at")
      .eq("client_id", id)
      .order("updated_at", { ascending: false })
      .returns<ConversationRow[]>(),
    supabase
      .from("appointments")
      .select(
        "id, status, scheduled_at, duration_min, treatment_id, treatment:treatments(name_en, name_he, name_ar, prep_instructions)",
      )
      .eq("client_id", id)
      .order("scheduled_at", { ascending: false })
      .returns<AppointmentRow[]>(),
    supabase
      .from("staff")
      .select("id, full_name")
      .eq("active", true)
      .order("full_name", { ascending: true })
      .returns<{ id: string; full_name: string }[]>(),
    supabase
      .from("treatments")
      .select("id, name_en, name_he, name_ar")
      .eq("active", true)
      .order("name_en", { ascending: true })
      .returns<TreatmentOption[]>(),
    supabase
      .from("treatment_courses")
      .select(
        "*, treatment:treatments(name_en, name_he, name_ar)",
      )
      .eq("client_id", id)
      .order("created_at", { ascending: false })
      .returns<CourseQueryRow[]>(),
    supabase
      .from("follow_ups")
      .select("*")
      .eq("client_id", id)
      .order("done", { ascending: true })
      .order("due_date", { ascending: true, nullsFirst: false })
      .returns<FollowUp[]>(),
  ]);

  const conversations = conversationsRes.data ?? [];
  const appointments = appointmentsRes.data ?? [];
  const staffList = staffRes.data ?? [];
  const activeTreatments = treatmentsRes.data ?? [];
  const courses = (coursesRes.data ?? []).map((c) => ({
    ...c,
    treatmentName: c.treatment?.[`name_${locale}`] ?? tc("none"),
  }));
  const followUps = followUpsRes.data ?? [];
  const intakeEntries =
    client.intake && typeof client.intake === "object" && !Array.isArray(client.intake)
      ? Object.entries(client.intake as Record<string, unknown>)
      : [];
  const notes = client.notes?.split("\n").filter(Boolean) ?? [];
  const displayName = client.name ?? tcl("title");

  // Per-client "handling" summary, derived from the appointment history.
  const nowMs = Date.now();
  const upcomingAppts = appointments
    .filter(
      (a) =>
        a.status !== "cancelled" &&
        new Date(a.scheduled_at).getTime() >= nowMs,
    )
    .sort(
      (a, b) =>
        new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime(),
    );
  const nextAppt = upcomingAppts[0] ?? null;
  const visitsCompleted = appointments.filter(
    (a) =>
      a.status === "completed" ||
      (a.status !== "cancelled" &&
        new Date(a.scheduled_at).getTime() < nowMs),
  ).length;
  const nextPrep = nextAppt?.treatment?.prep_instructions ?? null;

  // Deleting a client is destructive + admin-only — gate the affordance here
  // (the server action enforces it too).
  const staff = await getSessionStaff();
  const isAdmin = staff?.role === "admin";
  // Session notes are clinical — only staff who can write treatments (clinician
  // / admin) get the add/edit affordance (the server action enforces it too).
  const canWriteSessionNotes = staff ? can(staff.role, "treatments", "write") : false;

  // Per-session treatment notes live in a RLS-locked table (no policies), so we
  // read them with the admin client and tolerate the table not existing yet
  // (pre-migration), like fetchSchedule does.
  const notesByAppointment: Record<string, SessionNote> = {};
  try {
    const { data: sessionNotes } = await createAdminClient()
      .from("session_notes")
      .select("*")
      .eq("client_id", id)
      .returns<SessionNote[]>();
    for (const n of sessionNotes ?? []) {
      if (n.appointment_id) notesByAppointment[n.appointment_id] = n;
    }
  } catch {
    // table not migrated yet — leave notes empty
  }

  const sessionRows: SessionRow[] = appointments.map((a) => ({
    id: a.id,
    status: a.status,
    scheduled_at: a.scheduled_at,
    duration_min: a.duration_min,
    treatment_id: a.treatment_id,
    treatmentName: a.treatment?.[`name_${locale}`] ?? tc("none"),
  }));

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
        {isAdmin ? (
          <DeleteClientButton id={client.id} name={displayName} />
        ) : null}
      </PageHeader>

      <Tabs defaultValue="profile">
        <TabsList>
          <TabsTrigger value="profile">{t("profile")}</TabsTrigger>
          <TabsTrigger value="handling">{th("title")}</TabsTrigger>
          <TabsTrigger value="appointments">{t("appointments")}</TabsTrigger>
          <TabsTrigger value="conversations">{t("conversations")}</TabsTrigger>
        </TabsList>

        {/* Profile */}
        <TabsContent value="profile" className="space-y-4">
          <Card>
            <CardContent className="flex items-start gap-4 pt-6">
              <Avatar size="lg" className="size-14">
                <AvatarFallback className="bg-gradient-to-br from-brand/20 to-brand-2/20 text-base font-semibold text-foreground">
                  {initials(displayName)}
                </AvatarFallback>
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

        {/* Handling */}
        <TabsContent value="handling" className="space-y-4">
          <ClientHandling
            clientId={client.id}
            assignedTo={client.assigned_to}
            pipelineStage={client.pipeline_stage}
            staff={staffList}
            treatments={activeTreatments}
            courses={courses}
            followUps={followUps}
          />
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{th("intake")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-xs text-muted-foreground">
                {client.consent_signed_at
                  ? th("consentSigned", {
                      date: formatDate(client.consent_signed_at, locale),
                    })
                  : th("consentNone")}
              </p>
              {intakeEntries.length === 0 ? (
                <p className="text-sm text-muted-foreground">{th("noIntake")}</p>
              ) : (
                <dl className="grid gap-3 sm:grid-cols-2">
                  {intakeEntries.map(([k, v]) => (
                    <div key={k} className="space-y-0.5">
                      <dt className="text-xs text-muted-foreground capitalize">
                        {k.replace(/_/g, " ")}
                      </dt>
                      <dd className="text-sm">{String(v)}</dd>
                    </div>
                  ))}
                </dl>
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
        <TabsContent value="appointments" className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <SummaryTile
              icon={CheckCircle2}
              label={t("visitsCompleted")}
              value={String(visitsCompleted)}
            />
            <SummaryTile
              icon={CalendarClock}
              label={t("upcoming")}
              value={String(upcomingAppts.length)}
            />
            <SummaryTile
              icon={CalendarDays}
              label={t("nextAppointment")}
              value={
                nextAppt
                  ? formatDateTime(nextAppt.scheduled_at, locale)
                  : t("noUpcoming")
              }
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Sparkles className="size-4 text-brand" />
                  {t("preCare")}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">
                  {nextPrep ?? t("preCareNone")}
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <HeartPulse className="size-4 text-brand-2" />
                  {t("postCare")}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">{t("postCareBody")}</p>
              </CardContent>
            </Card>
          </div>

          <SessionHistory
            clientId={client.id}
            sessions={sessionRows}
            notesByAppointment={notesByAppointment}
            canWrite={canWriteSessionNotes}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
