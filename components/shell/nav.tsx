"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  BellRing,
  CalendarDays,
  Clock,
  Inbox,
  LayoutDashboard,
  MessageSquare,
  Package,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Users,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  navItemsForRole,
  NAV_SECTIONS,
  type IconName,
  type NavSection,
} from "@/lib/rbac";
import type { Role } from "@/types/database";

const ICONS: Record<IconName, LucideIcon> = {
  LayoutDashboard,
  Users,
  MessageSquare,
  Inbox,
  CalendarDays,
  BellRing,
  Sparkles,
  ShoppingCart,
  Package,
  ShieldCheck,
  Clock,
  Settings,
};

const SECTION_LABEL: Record<NavSection, string> = {
  workspace: "sectionWorkspace",
  catalog: "sectionCatalog",
  admin: "sectionAdmin",
};

export function Nav({
  role,
  onNavigate,
}: {
  role: Role;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const t = useTranslations("nav");
  const items = navItemsForRole(role);

  return (
    <nav className="flex flex-col gap-5">
      {NAV_SECTIONS.map((section) => {
        const sectionItems = items.filter((i) => i.section === section);
        if (sectionItems.length === 0) return null;
        return (
          <div key={section} className="flex flex-col gap-1">
            <p className="px-3 pb-1 text-[0.68rem] font-semibold uppercase tracking-wider text-muted-foreground/60">
              {t(SECTION_LABEL[section])}
            </p>
            {sectionItems.map((item) => {
              const Icon = ICONS[item.icon];
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavigate}
                  target={item.newTab ? "_blank" : undefined}
                  rel={item.newTab ? "noopener noreferrer" : undefined}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "group relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all",
                    active
                      ? "bg-brand-gradient text-white shadow-brand-glow"
                      : "text-muted-foreground hover:bg-accent hover:text-foreground",
                  )}
                >
                  {active && (
                    <span className="absolute inset-y-2 -start-3 w-1 rounded-full bg-white/90" />
                  )}
                  <Icon
                    className={cn(
                      "size-4 shrink-0 transition-transform group-hover:scale-110",
                      active && "drop-shadow",
                    )}
                  />
                  <span>{t(item.labelKey)}</span>
                </Link>
              );
            })}
          </div>
        );
      })}
    </nav>
  );
}
