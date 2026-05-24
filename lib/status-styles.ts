import type {
  AppointmentStatus,
  ClientStatus,
  ConversationStatus,
  HandoffStatus,
  Priority,
} from "@/types/database";

/**
 * Tailwind class strings for status badges. Passed to <Badge className> — since
 * the Badge uses tailwind-merge, these override the default variant colors.
 */

export const clientStatusStyle: Record<ClientStatus, string> = {
  new: "bg-blue-100 text-blue-700",
  active: "bg-emerald-100 text-emerald-700",
  booked: "bg-amber-100 text-amber-800",
  completed: "bg-neutral-200 text-neutral-600",
};

export const conversationStatusStyle: Record<ConversationStatus, string> = {
  bot_active: "bg-violet-100 text-violet-700",
  handoff_pending: "bg-amber-100 text-amber-800",
  human_active: "bg-emerald-100 text-emerald-700",
  closed: "bg-muted text-muted-foreground",
};

export const handoffStatusStyle: Record<HandoffStatus, string> = {
  pending: "bg-amber-100 text-amber-800",
  taken: "bg-emerald-100 text-emerald-700",
  resolved: "bg-muted text-muted-foreground",
};

export const priorityStyle: Record<Priority, string> = {
  low: "bg-muted text-muted-foreground",
  normal: "bg-blue-100 text-blue-700",
  high: "bg-amber-100 text-amber-800",
  urgent: "bg-red-100 text-red-700",
};

export const appointmentStatusStyle: Record<AppointmentStatus, string> = {
  booked: "bg-blue-100 text-blue-700",
  confirmed: "bg-emerald-100 text-emerald-700",
  completed: "bg-neutral-200 text-neutral-700",
  cancelled: "bg-red-100 text-red-700",
  no_show: "bg-amber-100 text-amber-800",
};
