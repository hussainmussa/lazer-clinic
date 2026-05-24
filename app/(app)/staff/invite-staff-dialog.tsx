"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Check, Copy } from "lucide-react";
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
import { inviteStaff } from "./actions";
import type { Locale, Role } from "@/types/database";

const ROLES: Role[] = ["secretary", "clinician", "admin"];
const LANGUAGES: Locale[] = ["en", "he", "ar"];

export function InviteStaffDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("staff");
  const tc = useTranslations("common");
  const tl = useTranslations("languages");
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("secretary");
  const [language, setLanguage] = useState<Locale>("en");
  const [createdPassword, setCreatedPassword] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (open) {
      setFullName("");
      setEmail("");
      setRole("secretary");
      setLanguage("en");
      setCreatedPassword(null);
      setCopied(false);
    }
  }, [open]);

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
    if (!fullName.trim() || !email.trim()) return;

    startTransition(async () => {
      const result = await inviteStaff({
        full_name: fullName.trim(),
        email: email.trim(),
        role,
        preferred_language: language,
      });

      if (result.error || !result.password) {
        toast.error(result.error ?? "create_failed");
        return;
      }
      toast.success(t("invited"));
      setCreatedPassword(result.password);
      router.refresh();
    });
  }

  async function copyPassword() {
    if (!createdPassword) return;
    await navigator.clipboard.writeText(createdPassword);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("inviteStaff")}</DialogTitle>
        </DialogHeader>

        {createdPassword ? (
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>{t("tempPassword")}</Label>
              <div className="flex items-center gap-2">
                <Input
                  readOnly
                  value={createdPassword}
                  dir="ltr"
                  className="font-mono"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  onClick={copyPassword}
                  aria-label={tc("copy")}
                >
                  {copied ? <Check /> : <Copy />}
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                {t("tempPasswordHint")}
              </p>
            </div>
            <DialogFooter>
              <DialogClose render={<Button />}>{tc("close")}</DialogClose>
            </DialogFooter>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="invite-name">{t("fullName")}</Label>
              <Input
                id="invite-name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                autoFocus
              />
            </div>
            <div className="grid gap-2">
              <Label htmlFor="invite-email">{t("email")}</Label>
              <Input
                id="invite-email"
                type="email"
                dir="ltr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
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
                {pending ? tc("saving") : t("invite")}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
