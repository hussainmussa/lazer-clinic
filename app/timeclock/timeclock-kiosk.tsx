"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Clock, LogIn, LogOut, ShieldCheck, Delete } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { punch } from "./actions";
import { ManagerPanel } from "./manager-panel";

export type KioskWorker = {
  id: string;
  name: string;
  hasPin: boolean;
  clockedInSince: string | null;
};

/** PunchResult error code → i18n key under the `timeclock` namespace. */
const PUNCH_ERROR_KEYS: Record<string, string> = {
  bad_pin: "errBadPin",
  no_pin: "errNoPin",
  already_in: "errAlreadyIn",
  not_in: "errNotIn",
  unknown: "errUnknown",
};

function timeOnly(iso: string): string {
  return new Date(iso).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function TimeclockKiosk({
  initialWorkers,
  embedded = false,
}: {
  initialWorkers: KioskWorker[];
  /** Rendered inside the CRM shell (as a nav tab) rather than the full-screen tablet kiosk. */
  embedded?: boolean;
}) {
  const router = useRouter();
  const t = useTranslations("timeclock");
  const [now, setNow] = useState(() => Date.now());
  const [target, setTarget] = useState<{
    worker: KioskWorker;
    action: "in" | "out";
  } | null>(null);
  const [managerOpen, setManagerOpen] = useState(false);

  // Live clock so "clocked in for Xh Ym" stays fresh.
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  return (
    <div
      className={cn(
        !embedded && "min-h-dvh bg-muted/30 p-4 sm:p-8",
      )}
    >
      <div className={cn(!embedded && "mx-auto max-w-3xl")}>
        <header
          className={cn(
            "mb-6 flex items-center gap-3",
            embedded ? "justify-end" : "justify-between",
          )}
        >
          {!embedded && (
            <div className="flex items-center gap-2">
              <Clock className="h-6 w-6 text-primary" />
              <h1 className="text-xl font-semibold">{t("title")}</h1>
            </div>
          )}
          <div className="flex items-center gap-3">
            <span className="tabular-nums text-lg font-medium text-muted-foreground">
              {new Date(now).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setManagerOpen(true)}
            >
              <ShieldCheck className="mr-1.5 h-4 w-4" />
              {t("manager")}
            </Button>
          </div>
        </header>

        {initialWorkers.length === 0 ? (
          <p className="rounded-xl border bg-card p-8 text-center text-muted-foreground">
            {t("noStaff")}
          </p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {initialWorkers.map((w) => {
              const inSince = w.clockedInSince;
              return (
                <li
                  key={w.id}
                  className={cn(
                    "rounded-xl border bg-card p-4 shadow-sm",
                    inSince && "border-emerald-300 dark:border-emerald-500/40",
                  )}
                >
                  <div className="mb-3 flex items-start justify-between gap-2">
                    <span className="text-lg font-medium">{w.name}</span>
                    {inSince ? (
                      <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100 dark:bg-emerald-500/20 dark:text-emerald-300">
                        {t("inSince", { time: timeOnly(inSince) })}
                      </Badge>
                    ) : (
                      <Badge variant="secondary">{t("out")}</Badge>
                    )}
                  </div>
                  <div className="flex gap-2">
                    <Button
                      className="flex-1"
                      disabled={!!inSince}
                      onClick={() => setTarget({ worker: w, action: "in" })}
                    >
                      <LogIn className="mr-1.5 h-4 w-4" />
                      {t("enter")}
                    </Button>
                    <Button
                      className="flex-1"
                      variant="outline"
                      disabled={!inSince}
                      onClick={() => setTarget({ worker: w, action: "out" })}
                    >
                      <LogOut className="mr-1.5 h-4 w-4" />
                      {t("exit")}
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {target && (
        <PinDialog
          worker={target.worker}
          action={target.action}
          onClose={() => setTarget(null)}
          onDone={() => {
            setTarget(null);
            router.refresh();
          }}
        />
      )}

      <ManagerPanel open={managerOpen} onOpenChange={setManagerOpen} />
    </div>
  );
}

function PinDialog({
  worker,
  action,
  onClose,
  onDone,
}: {
  worker: KioskWorker;
  action: "in" | "out";
  onClose: () => void;
  onDone: () => void;
}) {
  const t = useTranslations("timeclock");
  const [pin, setPin] = useState("");
  const [pending, startTransition] = useTransition();

  function submit(value: string) {
    startTransition(async () => {
      const res = await punch(worker.id, value, action);
      if (res.ok) {
        toast.success(
          t(res.action === "in" ? "clockedIn" : "clockedOut", {
            name: res.name,
            time: timeOnly(res.at),
          }),
        );
        onDone();
      } else {
        toast.error(t(PUNCH_ERROR_KEYS[res.error] ?? "errUnknown"));
        setPin("");
      }
    });
  }

  function press(d: string) {
    setPin((p) => {
      const next = (p + d).slice(0, 6);
      return next;
    });
  }

  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-xs">
        <DialogHeader>
          <DialogTitle className="text-center">
            {worker.name} — {action === "in" ? t("enter") : t("exit")}
          </DialogTitle>
        </DialogHeader>

        <div className="mb-2 flex justify-center gap-2" aria-label={t("pinAria")}>
          {Array.from({ length: 6 }).map((_, i) => (
            <span
              key={i}
              className={cn(
                "h-3 w-3 rounded-full border",
                i < pin.length ? "bg-primary border-primary" : "bg-transparent",
              )}
            />
          ))}
        </div>

        <div className="grid grid-cols-3 gap-2">
          {keys.map((k) => (
            <Button
              key={k}
              variant="outline"
              className="h-14 text-xl"
              disabled={pending}
              onClick={() => press(k)}
            >
              {k}
            </Button>
          ))}
          <Button
            variant="ghost"
            className="h-14"
            disabled={pending || pin.length === 0}
            onClick={() => setPin((p) => p.slice(0, -1))}
            aria-label={t("deleteAria")}
          >
            <Delete className="h-5 w-5" />
          </Button>
          <Button
            variant="outline"
            className="h-14 text-xl"
            disabled={pending}
            onClick={() => press("0")}
          >
            0
          </Button>
          <Button
            className="h-14"
            disabled={pending || pin.length < 4}
            onClick={() => submit(pin)}
          >
            {t("ok")}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
