"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Loader2, Trash2, LogOut, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { formatDuration } from "@/lib/time-clock";
import {
  managerReport,
  managerDeleteEntry,
  managerForceOut,
  managerEditEntry,
  type ReportWorker,
} from "./actions";

function fmt(iso: string): string {
  return new Date(iso).toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** <input type="datetime-local"> value from an ISO string, in local time. */
function toLocalInput(iso: string): string {
  const d = new Date(iso);
  const off = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - off).toISOString().slice(0, 16);
}

export function ManagerPanel({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const t = useTranslations("timeclock");
  const [password, setPassword] = useState("");
  const [authed, setAuthed] = useState(false);
  const [workers, setWorkers] = useState<ReportWorker[]>([]);
  const [pending, startTransition] = useTransition();

  function load(pw: string) {
    startTransition(async () => {
      const res = await managerReport(pw);
      if (res.ok) {
        setAuthed(true);
        setWorkers(res.workers);
      } else {
        toast.error(t("wrongPassword"));
      }
    });
  }

  function reset() {
    setPassword("");
    setAuthed(false);
    setWorkers([]);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        onOpenChange(o);
        if (!o) reset();
      }}
    >
      <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("managerTitle")}</DialogTitle>
        </DialogHeader>

        {!authed ? (
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              load(password);
            }}
          >
            <Input
              type="password"
              autoFocus
              placeholder={t("passwordPlaceholder")}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <Button type="submit" disabled={pending || !password}>
              {pending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                t("unlock")
              )}
            </Button>
          </form>
        ) : (
          <div className="space-y-4">
            <div className="flex justify-end">
              <Button
                variant="outline"
                size="sm"
                disabled={pending}
                onClick={() => load(password)}
              >
                <RefreshCw className="mr-1.5 h-4 w-4" />
                {t("refresh")}
              </Button>
            </div>
            {workers.map((w) => (
              <WorkerBlock
                key={w.staffId}
                worker={w}
                password={password}
                onChanged={() => load(password)}
                busy={pending}
              />
            ))}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

function WorkerBlock({
  worker,
  password,
  onChanged,
  busy,
}: {
  worker: ReportWorker;
  password: string;
  onChanged: () => void;
  busy: boolean;
}) {
  const t = useTranslations("timeclock");
  const [, startTransition] = useTransition();

  function act(fn: () => Promise<{ ok: boolean }>, okMsg: string) {
    startTransition(async () => {
      const res = await fn();
      if (res.ok) {
        toast.success(okMsg);
        onChanged();
      } else {
        toast.error(t("actionFailed"));
      }
    });
  }

  return (
    <div className="rounded-lg border bg-card p-3">
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="font-medium">{worker.name}</span>
          {worker.isOpen && (
            <Badge className="bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300">
              {t("clockedInBadge")}
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold tabular-nums">
            {formatDuration(worker.totalMs)}
          </span>
          {worker.isOpen && (
            <Button
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() =>
                act(
                  () => managerForceOut(password, worker.staffId),
                  t("workerClockedOut", { name: worker.name }),
                )
              }
            >
              <LogOut className="mr-1 h-3.5 w-3.5" />
              {t("forceOut")}
            </Button>
          )}
        </div>
      </div>

      {worker.entries.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("noPunches")}</p>
      ) : (
        <ul className="divide-y text-sm">
          {worker.entries.map((e) => (
            <EntryRow key={e.id} entry={e} password={password} act={act} />
          ))}
        </ul>
      )}
    </div>
  );
}

function EntryRow({
  entry,
  password,
  act,
}: {
  entry: ReportWorker["entries"][number];
  password: string;
  act: (fn: () => Promise<{ ok: boolean }>, okMsg: string) => void;
}) {
  const t = useTranslations("timeclock");
  const [editing, setEditing] = useState(false);
  const [inVal, setInVal] = useState(toLocalInput(entry.clock_in_at));
  const [outVal, setOutVal] = useState(
    entry.clock_out_at ? toLocalInput(entry.clock_out_at) : "",
  );

  function save() {
    act(
      () =>
        managerEditEntry(password, entry.id, {
          clock_in_at: new Date(inVal).toISOString(),
          clock_out_at: outVal ? new Date(outVal).toISOString() : null,
        }),
      t("entryUpdated"),
    );
    setEditing(false);
  }

  if (editing) {
    return (
      <li className="flex flex-wrap items-center gap-2 py-2">
        <Input
          type="datetime-local"
          className="h-8 w-auto"
          value={inVal}
          onChange={(e) => setInVal(e.target.value)}
        />
        <span className="text-muted-foreground">→</span>
        <Input
          type="datetime-local"
          className="h-8 w-auto"
          value={outVal}
          onChange={(e) => setOutVal(e.target.value)}
        />
        <Button size="sm" onClick={save}>
          {t("save")}
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>
          {t("cancel")}
        </Button>
      </li>
    );
  }

  return (
    <li className="flex items-center justify-between gap-2 py-2">
      <span className="tabular-nums">
        {fmt(entry.clock_in_at)} →{" "}
        {entry.clock_out_at ? (
          fmt(entry.clock_out_at)
        ) : (
          <span className="text-emerald-600">{t("stillIn")}</span>
        )}
        {entry.edited && (
          <span className="ml-1 text-xs text-muted-foreground">
            {t("edited")}
          </span>
        )}
      </span>
      <div className="flex items-center gap-1">
        <span className="mr-1 text-xs font-medium tabular-nums text-muted-foreground">
          {formatDuration(entry.ms)}
        </span>
        <Button size="sm" variant="ghost" onClick={() => setEditing(true)}>
          {t("edit")}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          onClick={() =>
            act(
              () => managerDeleteEntry(password, entry.id),
              t("entryDeleted"),
            )
          }
        >
          <Trash2 className="h-3.5 w-3.5 text-destructive" />
        </Button>
      </div>
    </li>
  );
}
