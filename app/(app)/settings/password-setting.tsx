"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { changePassword } from "./actions";

export function PasswordSetting() {
  const t = useTranslations("settings");
  const tc = useTranslations("common");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [pending, startTransition] = useTransition();

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8) {
      toast.error(t("passwordTooShort"));
      return;
    }
    if (password !== confirm) {
      toast.error(t("passwordMismatch"));
      return;
    }

    startTransition(async () => {
      const result = await changePassword(password);
      if (result.error) {
        toast.error(
          result.error === "too_short" ? t("passwordTooShort") : result.error,
        );
        return;
      }
      toast.success(t("passwordChanged"));
      setPassword("");
      setConfirm("");
    });
  }

  return (
    <form onSubmit={onSubmit} className="grid max-w-sm gap-4">
      <div className="grid gap-2">
        <Label htmlFor="new-password">{t("newPassword")}</Label>
        <Input
          id="new-password"
          type="password"
          dir="ltr"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="confirm-password">{t("confirmPassword")}</Label>
        <Input
          id="confirm-password"
          type="password"
          dir="ltr"
          autoComplete="new-password"
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          required
        />
      </div>
      <div>
        <Button type="submit" disabled={pending || !password || !confirm}>
          {pending ? tc("saving") : t("changePassword")}
        </Button>
      </div>
    </form>
  );
}
