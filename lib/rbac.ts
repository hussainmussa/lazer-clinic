import type { Role } from "@/types/database";

export type Resource =
  | "clients"
  | "conversations"
  | "handoffs"
  | "appointments"
  | "treatments"
  | "products"
  | "sales"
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
    // Secretaries can ring up sales but not manage the product catalog, and
    // voiding a sale is admin-only (enforced in the voidSale action).
    products: ["read"],
    sales: ["read", "write"],
    staff: [],
  },
  clinician: {
    clients: ["read", "write"],
    conversations: ["read", "write"],
    handoffs: ["read", "write"],
    appointments: ["read", "write"],
    treatments: ["read", "write"],
    products: ["read", "write"],
    sales: ["read", "write"],
    staff: [],
  },
  admin: {
    clients: ["read", "write"],
    conversations: ["read", "write"],
    handoffs: ["read", "write"],
    appointments: ["read", "write"],
    treatments: ["read", "write"],
    products: ["read", "write"],
    sales: ["read", "write"],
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
  | "MessageSquare"
  | "Inbox"
  | "CalendarDays"
  | "BellRing"
  | "Sparkles"
  | "ShoppingCart"
  | "Package"
  | "ShieldCheck"
  | "Clock"
  | "Settings";

/** Sidebar groups — keys resolve to `nav.section*` translations. */
export type NavSection = "workspace" | "catalog" | "admin";

export interface NavItem {
  href: string;
  /** i18n key under the `nav` namespace. */
  labelKey: string;
  icon: IconName;
  /** Which sidebar group this item belongs to. */
  section: NavSection;
  /** Resource gating visibility; omit for pages everyone can see. */
  resource?: Resource;
  /** Open in a new tab (e.g. the public kiosk, which lives outside the app shell). */
  newTab?: boolean;
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/", labelKey: "dashboard", icon: "LayoutDashboard", section: "workspace" },
  {
    href: "/clients",
    labelKey: "clients",
    icon: "Users",
    section: "workspace",
    resource: "clients",
  },
  {
    href: "/conversations",
    labelKey: "conversations",
    icon: "MessageSquare",
    section: "workspace",
    resource: "conversations",
  },
  {
    href: "/handoffs",
    labelKey: "handoffs",
    icon: "Inbox",
    section: "workspace",
    resource: "handoffs",
  },
  {
    href: "/appointments",
    labelKey: "appointments",
    icon: "CalendarDays",
    section: "workspace",
    resource: "appointments",
  },
  {
    href: "/notifications",
    labelKey: "notifications",
    icon: "BellRing",
    section: "workspace",
    resource: "appointments",
  },
  {
    href: "/treatments",
    labelKey: "treatments",
    icon: "Sparkles",
    section: "catalog",
    resource: "treatments",
  },
  {
    href: "/pos",
    labelKey: "pos",
    icon: "ShoppingCart",
    section: "catalog",
    resource: "sales",
  },
  {
    href: "/products",
    labelKey: "products",
    icon: "Package",
    section: "catalog",
    resource: "products",
  },
  {
    href: "/staff",
    labelKey: "staff",
    icon: "ShieldCheck",
    section: "admin",
    resource: "staff",
  },
  {
    href: "/attendance",
    labelKey: "timeclock",
    icon: "Clock",
    section: "admin",
  },
  { href: "/settings", labelKey: "settings", icon: "Settings", section: "admin" },
];

/** Order in which sidebar sections render. */
export const NAV_SECTIONS: NavSection[] = ["workspace", "catalog", "admin"];

/** Nav items the given role is allowed to see. */
export function navItemsForRole(role: Role): NavItem[] {
  return NAV_ITEMS.filter((item) => !item.resource || can(role, item.resource));
}
