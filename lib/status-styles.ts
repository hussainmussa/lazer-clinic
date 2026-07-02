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
 *
 * Each entry carries an explicit dark-mode variant so badges stay legible in
 * both themes (the light-only `*-100/700` pairs wash out on a dark surface).
 */

export const clientStatusStyle: Record<ClientStatus, string> = {
  new: "bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300",
  active:
    "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  booked: "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
  completed:
    "bg-neutral-200 text-neutral-600 dark:bg-neutral-500/20 dark:text-neutral-300",
};

export const conversationStatusStyle: Record<ConversationStatus, string> = {
  bot_active:
    "bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300",
  handoff_pending:
    "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
  human_active:
    "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  closed: "bg-muted text-muted-foreground",
};

export const handoffStatusStyle: Record<HandoffStatus, string> = {
  pending: "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
  taken:
    "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  resolved: "bg-muted text-muted-foreground",
  expired: "bg-muted text-muted-foreground",
};

export const priorityStyle: Record<Priority, string> = {
  low: "bg-muted text-muted-foreground",
  normal: "bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300",
  high: "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
  urgent: "bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300",
};

export const appointmentStatusStyle: Record<AppointmentStatus, string> = {
  booked: "bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300",
  confirmed:
    "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300",
  completed:
    "bg-neutral-200 text-neutral-700 dark:bg-neutral-500/20 dark:text-neutral-300",
  cancelled: "bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-300",
  no_show: "bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300",
};

/**
 * Solid accent colors per appointment status — used to paint calendar event
 * blocks and the matching legend swatches. Kept as hex (not CSS vars) because
 * react-big-calendar applies them via inline `style`.
 */
export const appointmentStatusHex: Record<AppointmentStatus, string> = {
  booked: "#3b82f6",
  confirmed: "#10b981",
  completed: "#64748b",
  cancelled: "#ef4444",
  no_show: "#f59e0b",
};
