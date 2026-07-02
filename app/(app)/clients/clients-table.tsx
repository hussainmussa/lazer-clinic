"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { ArrowDown, ArrowUp, ChevronsUpDown, Search, Users } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { EmptyState } from "@/components/shared/empty-state";
import { clientStatusStyle } from "@/lib/status-styles";
import { formatDate, initials } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ClientStatus, Locale } from "@/types/database";
import type { ClientListRow } from "./page";

type SortKey = "name" | "last_contact_at";
type SortState = { key: SortKey; dir: "asc" | "desc" };

const STATUSES: ClientStatus[] = ["new", "active", "booked", "completed"];

export function ClientsTable({ clients }: { clients: ClientListRow[] }) {
  const t = useTranslations("clients");
  const tc = useTranslations("common");
  const router = useRouter();
  const locale = useLocale() as Locale;

  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<ClientStatus | "all">("all");
  const [sort, setSort] = useState<SortState>({ key: "name", dir: "asc" });

  const statusItems = useMemo<Record<string, string>>(
    () => ({
      all: tc("all"),
      new: t("status.new"),
      active: t("status.active"),
      booked: t("status.booked"),
      completed: t("status.completed"),
    }),
    [t, tc],
  );

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = clients.filter((c) => {
      if (status !== "all" && c.status !== status) return false;
      if (!q) return true;
      return (
        (c.name ?? "").toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q)
      );
    });
    const dir = sort.dir === "asc" ? 1 : -1;
    return [...filtered].sort((a, b) => {
      if (sort.key === "name") {
        return (a.name ?? "").localeCompare(b.name ?? "", locale) * dir;
      }
      const av = a.last_contact_at ? new Date(a.last_contact_at).getTime() : 0;
      const bv = b.last_contact_at ? new Date(b.last_contact_at).getTime() : 0;
      return (av - bv) * dir;
    });
  }, [clients, query, status, sort, locale]);

  function toggleSort(key: SortKey) {
    setSort((s) =>
      s.key === key
        ? { key, dir: s.dir === "asc" ? "desc" : "asc" }
        : { key, dir: "asc" },
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 start-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("searchPlaceholder")}
            className="ps-8"
            aria-label={tc("search")}
          />
        </div>
        <Select
          value={status}
          onValueChange={(value) => {
            if (value) setStatus(value as ClientStatus | "all");
          }}
          items={statusItems}
        >
          <SelectTrigger className="sm:w-44" aria-label={t("filterStatus")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{tc("all")}</SelectItem>
            {STATUSES.map((s) => (
              <SelectItem key={s} value={s}>
                {t(`status.${s}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {clients.length === 0 ? (
        <EmptyState
          icon={Users}
          title={t("empty")}
          description={t("emptyDescription")}
        />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={Search}
          title={t("emptySearch")}
          description={t("emptySearchDescription")}
        />
      ) : (
        <>
          {/* Mobile: tappable cards (the table is too cramped on phones) */}
          <ul className="space-y-2 md:hidden">
            {rows.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => router.push(`/clients/${c.id}`)}
                  className="flex w-full items-center gap-3 rounded-xl border bg-card p-3 text-start transition-colors active:bg-muted/50"
                >
                  <Avatar size="sm">
                    <AvatarFallback className="bg-gradient-to-br from-brand/20 to-brand-2/20 font-semibold text-foreground">
                      {c.name ? initials(c.name) : "?"}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-medium">{c.name ?? "—"}</span>
                      <Badge className={cn("shrink-0", clientStatusStyle[c.status])}>
                        {t(`status.${c.status}`)}
                      </Badge>
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                      <span dir="ltr" className="truncate">
                        {c.phone}
                      </span>
                      <span className="shrink-0 tabular-nums">
                        {c.last_contact_at
                          ? formatDate(c.last_contact_at, locale)
                          : t("neverContacted")}
                      </span>
                    </div>
                  </div>
                </button>
              </li>
            ))}
          </ul>

          {/* Desktop: table */}
          <div className="hidden overflow-hidden rounded-xl border md:block">
          <Table containerClassName="max-h-[calc(100svh-17rem)]">
            <TableHeader className="sticky top-0 z-10 bg-card shadow-[0_1px_0_0_var(--border)]">
              <TableRow className="hover:bg-transparent">
                <TableHead>
                  <SortButton
                    label={t("columnName")}
                    state={sort}
                    sortKey="name"
                    onClick={() => toggleSort("name")}
                  />
                </TableHead>
                <TableHead>{t("columnPhone")}</TableHead>
                <TableHead>{t("columnStatus")}</TableHead>
                <TableHead className="text-end">
                  <SortButton
                    label={t("columnLastContact")}
                    state={sort}
                    sortKey="last_contact_at"
                    onClick={() => toggleSort("last_contact_at")}
                    align="end"
                  />
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((c) => (
                <TableRow
                  key={c.id}
                  className="cursor-pointer"
                  onClick={() => router.push(`/clients/${c.id}`)}
                >
                  <TableCell className="font-medium">
                    <div className="flex items-center gap-3">
                      <Avatar size="sm">
                        <AvatarFallback className="bg-gradient-to-br from-brand/20 to-brand-2/20 font-semibold text-foreground">
                          {c.name ? initials(c.name) : "?"}
                        </AvatarFallback>
                      </Avatar>
                      <Link
                        href={`/clients/${c.id}`}
                        className="hover:underline"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {c.name ?? "—"}
                      </Link>
                    </div>
                  </TableCell>
                  <TableCell dir="ltr" className="text-muted-foreground">
                    {c.phone}
                  </TableCell>
                  <TableCell>
                    <Badge className={cn(clientStatusStyle[c.status])}>
                      {t(`status.${c.status}`)}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-end tabular-nums text-muted-foreground">
                    {c.last_contact_at
                      ? formatDate(c.last_contact_at, locale)
                      : t("neverContacted")}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          </div>
        </>
      )}

      {rows.length > 0 ? (
        <p className="px-1 text-xs text-muted-foreground">
          {t("countLabel", { count: rows.length })}
        </p>
      ) : null}
    </div>
  );
}

function SortButton({
  label,
  state,
  sortKey,
  onClick,
  align = "start",
}: {
  label: string;
  state: SortState;
  sortKey: SortKey;
  onClick: () => void;
  align?: "start" | "end";
}) {
  const active = state.key === sortKey;
  const Icon = !active ? ChevronsUpDown : state.dir === "asc" ? ArrowUp : ArrowDown;
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex items-center gap-1 rounded px-1 py-0.5 transition-colors hover:text-foreground",
        align === "end" ? "-me-1 flex-row-reverse" : "-ms-1",
        active ? "text-foreground" : "text-muted-foreground",
      )}
    >
      {label}
      <Icon className="size-3.5" />
    </button>
  );
}
