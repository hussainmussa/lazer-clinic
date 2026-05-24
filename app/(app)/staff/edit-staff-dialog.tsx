"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { updateStaff } from "./actions";
import type { Locale, Role, Staff } from "@/types/database";

const ROLES: Role[] = ["secretary", "clinician", "admin"];
const LANGUAGES: Locale[] = ["en", "he", "ar"];

export function EditStaffDialog({
  staff,
  onOpenChange,
}: {
  staff: Staff | null;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("staff");
  const tc = useTranslations("common");
  const tl = useTranslations("languages");
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState<Role>("secretary");
  const [language, setLanguage] = useState<Locale>("en");

  useEffect(() => {
    if (staff) {
      setFullName(staff.full_name);
      setRole(staff.role);
      setLanguage(staff.preferred_language);
    }
  }, [staff]);

  const roleItems: Record<string, string> = {
    secretary: t("role_secretary"),
    clinician: t("role_clinician"),
    admin: t("role_admin"),
  };
  const languageItems: Record<string, string> = {
    en: tl("en"),
    he: tl("he"),
    ar: tl("ar"),
  };

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!staff || !fullName.trim()) return;

    startTransition(async () => {
      const result = await updateStaff(staff.id, {
        full_name: fullName.trim(),
        role,
        preferred_language: language,
      });
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(t("saved"));
      onOpenChange(false);
      router.refresh();
    });
  }

  return (
    <Dialog open={staff !== null} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("editStaff")}</DialogTitle>
        </DialogHeader>

        <form onSubmit={onSubmit} className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="edit-staff-name">{t("fullName")}</Label>
            <Input
              id="edit-staff-name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
            />
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label>{t("role")}</Label>
              <Select
                value={role}
                onValueChange={(value) => {
                  if (value) setRole(value as Role);
                }}
                items={roleItems}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ROLES.map((r) => (
                    <SelectItem key={r} value={r}>
                      {t(`role_${r}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label>{tc("language")}</Label>
              <Select
                value={language}
                onValueChange={(value) => {
                  if (value) setLanguage(value as Locale);
                }}
                items={languageItems}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {LANGUAGES.map((l) => (
                    <SelectItem key={l} value={l}>
                      {tl(l)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <DialogFooter>
            <DialogClose render={<Button variant="outline" type="button" />}>
              {tc("cancel")}
            </DialogClose>
            <Button type="submit" disabled={pending}>
              {pending ? tc("saving") : tc("save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
