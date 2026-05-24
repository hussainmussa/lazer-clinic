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
import { EmptyState } from "@/components/shared/empty-state";
import { cn } from "@/lib/utils";
import { setStaffActive } from "./actions";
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
        <div className="rounded-xl border">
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
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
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
