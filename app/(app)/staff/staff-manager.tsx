"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { ShieldCheck, UserPlus } from "lucide-react";
import { toast } from "sonner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { cn } from "@/lib/utils";
import { setStaffActive, deleteStaff } from "./actions";
import { InviteStaffDialog } from "./invite-staff-dialog";
import { EditStaffDialog } from "./edit-staff-dialog";
import type { Staff } from "@/types/database";

export function StaffManager({
  staff,
  currentStaffId,
}: {
  staff: Staff[];
  currentStaffId: string;
}) {
  const t = useTranslations("staff");
  const tc = useTranslations("common");
  const tl = useTranslations("languages");

  const [inviteOpen, setInviteOpen] = useState(false);
  const [editing, setEditing] = useState<Staff | null>(null);

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Button onClick={() => setInviteOpen(true)}>
          <UserPlus />
          {t("inviteStaff")}
        </Button>
      </div>

      {staff.length === 0 ? (
        <EmptyState icon={ShieldCheck} title={t("empty")} />
      ) : (
        <>
          {/* Mobile: cards */}
          <ul className="space-y-2 md:hidden">
            {staff.map((s) => (
              <li key={s.id} className="rounded-xl border bg-card p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{s.full_name}</p>
                    <p className="text-xs text-muted-foreground">
                      {t(`role_${s.role}`)} · {tl(s.preferred_language)}
                    </p>
                  </div>
                  <Badge
                    className={cn(
                      "shrink-0",
                      s.active
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-muted text-muted-foreground",
                    )}
                  >
                    {s.active ? t("active") : t("inactive")}
                  </Badge>
                </div>
                <div className="mt-2 flex justify-end gap-1">
                  <Button variant="ghost" size="sm" onClick={() => setEditing(s)}>
                    {tc("edit")}
                  </Button>
                  <ActiveButton
                    id={s.id}
                    active={s.active}
                    isSelf={s.id === currentStaffId}
                  />
                  {s.id !== currentStaffId ? (
                    <DeleteButton id={s.id} name={s.full_name} />
                  ) : null}
                </div>
              </li>
            ))}
          </ul>

          {/* Desktop: table */}
          <div className="hidden rounded-xl border md:block">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>{t("columnName")}</TableHead>
                <TableHead>{t("columnRole")}</TableHead>
                <TableHead>{t("columnLanguage")}</TableHead>
                <TableHead>{t("columnStatus")}</TableHead>
                <TableHead className="text-end">{tc("actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {staff.map((s) => (
                <TableRow key={s.id}>
                  <TableCell className="font-medium">{s.full_name}</TableCell>
                  <TableCell>{t(`role_${s.role}`)}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {tl(s.preferred_language)}
                  </TableCell>
                  <TableCell>
                    <Badge
                      className={cn(
                        s.active
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-muted text-muted-foreground",
                      )}
                    >
                      {s.active ? t("active") : t("inactive")}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-end">
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setEditing(s)}
                      >
                        {tc("edit")}
                      </Button>
                      <ActiveButton
                        id={s.id}
                        active={s.active}
                        isSelf={s.id === currentStaffId}
                      />
                      {s.id !== currentStaffId ? (
                        <DeleteButton id={s.id} name={s.full_name} />
                      ) : null}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          </div>
        </>
      )}

      <InviteStaffDialog
        open={inviteOpen}
        onOpenChange={setInviteOpen}
      />
      <EditStaffDialog
        staff={editing}
        onOpenChange={(next) => {
          if (!next) setEditing(null);
        }}
      />
    </div>
  );
}

function ActiveButton({
  id,
  active,
  isSelf,
}: {
  id: string;
  active: boolean;
  isSelf: boolean;
}) {
  const t = useTranslations("staff");
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function toggle() {
    startTransition(async () => {
      const result = await setStaffActive(id, !active);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(active ? t("deactivated") : t("activated"));
      router.refresh();
    });
  }

  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={toggle}
      // An admin can't deactivate their own account out from under themselves.
      disabled={pending || (isSelf && active)}
      className={active ? "text-destructive hover:text-destructive" : undefined}
    >
      {active ? t("deactivate") : t("activate")}
    </Button>
  );
}

function DeleteButton({ id, name }: { id: string; name: string }) {
  const t = useTranslations("staff");
  const tc = useTranslations("common");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  function onConfirm() {
    startTransition(async () => {
      const result = await deleteStaff(id);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(t("deleted"));
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={
          <Button
            variant="ghost"
            size="sm"
            className="text-destructive hover:text-destructive"
          >
            {tc("delete")}
          </Button>
        }
      />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("deleteConfirmTitle")}</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          {t("deleteConfirmBody", { name })}
        </p>
        <DialogFooter>
          <DialogClose render={<Button variant="outline">{tc("cancel")}</Button>} />
          <Button variant="destructive" onClick={onConfirm} disabled={pending}>
            {tc("delete")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
