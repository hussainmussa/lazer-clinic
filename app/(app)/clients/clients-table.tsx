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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { EmptyState } from "@/components/shared/empty-state";
import { clientStatusStyle } from "@/lib/status-styles";
import { formatDate } from "@/lib/format";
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
        <EmptyState icon={Users} title={t("empty")} />
      ) : rows.length === 0 ? (
        <EmptyState icon={Search} title={t("emptySearch")} />
      ) : (
        <div className="rounded-xl border">
          <Table>
            <TableHeader>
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
                <TableHead>
                  <SortButton
                    label={t("columnLastContact")}
                    state={sort}
                    sortKey="last_contact_at"
                    onClick={() => toggleSort("last_contact_at")}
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
                    <Link
                      href={`/clients/${c.id}`}
                      className="hover:underline"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {c.name ?? "—"}
                    </Link>
                  </TableCell>
                  <TableCell dir="ltr" className="text-muted-foreground">
                    {c.phone}
                  </TableCell>
                  <TableCell>
                    <Badge className={cn(clientStatusStyle[c.status])}>
                      {t(`status.${c.status}`)}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-muted-foreground tabular-nums">
                    {c.last_contact_at
                      ? formatDate(c.last_contact_at, locale)
                      : t("neverContacted")}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}

function SortButton({
  label,
  state,
  sortKey,
  onClick,
}: {
  label: string;
  state: SortState;
  sortKey: SortKey;
  onClick: () => void;
}) {
  const active = state.key === sortKey;
  const Icon = !active ? ChevronsUpDown : state.dir === "asc" ? ArrowUp : ArrowDown;
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "-ms-1 inline-flex items-center gap-1 rounded px-1 py-0.5 transition-colors hover:text-foreground",
        active ? "text-foreground" : "text-muted-foreground",
      )}
    >
      {label}
      <Icon className="size-3.5" />
    </button>
  );
}
