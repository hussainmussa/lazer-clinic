import type { Role } from "@/types/database";

export type Resource =
  | "clients"
  | "conversations"
  | "handoffs"
  | "appointments"
  | "treatments"
  | "staff";

export type Action = "read" | "write";

/**
 * Capability matrix. This mirrors — but does NOT replace — the database RLS
 * policies, which are the real enforcement. Here it only drives UI affordances
 * (hiding nav links, disabling buttons, gating client-side routes).
 */
const MATRIX: Record<Role, Record<Resource, Action[]>> = {
  secretary: {
    clients: ["read", "write"],
    conversations: ["read", "write"],
    handoffs: ["read", "write"],
    appointments: ["read", "write"],
    treatments: ["read"],
    staff: [],
  },
  clinician: {
    clients: ["read", "write"],
    conversations: ["read", "write"],
    handoffs: ["read", "write"],
    appointments: ["read", "write"],
    treatments: ["read", "write"],
    staff: [],
  },
  admin: {
    clients: ["read", "write"],
    conversations: ["read", "write"],
    handoffs: ["read", "write"],
    appointments: ["read", "write"],
    treatments: ["read", "write"],
    staff: ["read", "write"],
  },
};

export function can(
  role: Role,
  resource: Resource,
  action: Action = "read",
): boolean {
  return MATRIX[role][resource].includes(action);
}

/** Lucide icon names — resolved to components inside the (client) Sidebar. */
export type IconName =
  | "LayoutDashboard"
  | "Users"
  | "Inbox"
  | "CalendarDays"
  | "Sparkles"
  | "ShieldCheck"
  | "Settings";

export interface NavItem {
  href: string;
  /** i18n key under the `nav` namespace. */
  labelKey: string;
  icon: IconName;
  /** Resource gating visibility; omit for pages everyone can see. */
  resource?: Resource;
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/", labelKey: "dashboard", icon: "LayoutDashboard" },
  { href: "/clients", labelKey: "clients", icon: "Users", resource: "clients" },
  { href: "/handoffs", labelKey: "handoffs", icon: "Inbox", resource: "handoffs" },
  {
    href: "/appointments",
    labelKey: "appointments",
    icon: "CalendarDays",
    resource: "appointments",
  },
  {
    href: "/treatments",
    labelKey: "treatments",
    icon: "Sparkles",
    resource: "treatments",
  },
  { href: "/staff", labelKey: "staff", icon: "ShieldCheck", resource: "staff" },
  { href: "/settings", labelKey: "settings", icon: "Settings" },
];

/** Nav items the given role is allowed to see. */
export function navItemsForRole(role: Role): NavItem[] {
  return NAV_ITEMS.filter((item) => !item.resource || can(role, item.resource));
}
