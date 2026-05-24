"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Plus } from "lucide-react";
import { toast } from "sonner";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { createClientRecord } from "./actions";
import type { ClientStatus, Locale } from "@/types/database";

const STATUSES: ClientStatus[] = ["new", "active", "booked", "completed"];
const LANGUAGES: Locale[] = ["en", "he", "ar"];

export function AddClientDialog() {
  const t = useTranslations("clients");
  const td = useTranslations("clientDetail");
  const tc = useTranslations("common");
  const tl = useTranslations("languages");
  const router = useRouter();

  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [status, setStatus] = useState<ClientStatus>("new");
  const [language, setLanguage] = useState<Locale | "none">("none");
  const [pending, startTransition] = useTransition();

  const statusItems: Record<string, string> = {
    new: t("status.new"),
    active: t("status.active"),
    booked: t("status.booked"),
    completed: t("status.completed"),
  };
  const languageItems: Record<string, string> = {
    none: tc("none"),
    en: tl("en"),
    he: tl("he"),
    ar: tl("ar"),
  };

  function reset() {
    setName("");
    setPhone("");
    setStatus("new");
    setLanguage("none");
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) return;

    startTransition(async () => {
      const result = await createClientRecord({
        name: name.trim(),
        phone: phone.trim(),
        status,
        preferred_language: language === "none" ? null : language,
      });

      if (result.error) {
        toast.error(result.error);
        return;
      }

      toast.success(td("profileSaved"));
      reset();
      setOpen(false);
      if (result.id) router.push(`/clients/${result.id}`);
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) reset();
      }}
    >
      <DialogTrigger
        render={
          <Button>
            <Plus />
            {t("addClient")}
          </Button>
        }
      />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("addClient")}</DialogTitle>
        </DialogHeader>

        <form onSubmit={onSubmit} className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="add-client-name">{td("fullName")}</Label>
            <Input
              id="add-client-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              autoFocus
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="add-client-phone">{td("phone")}</Label>
            <Input
              id="add-client-phone"
              type="tel"
              dir="ltr"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
            />
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label>{td("status")}</Label>
              <Select
                value={status}
                onValueChange={(value) => {
                  if (value) setStatus(value as ClientStatus);
                }}
                items={statusItems}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STATUSES.map((s) => (
                    <SelectItem key={s} value={s}>
                      {t(`status.${s}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-2">
              <Label>{td("preferredLanguage")}</Label>
              <Select
                value={language}
                onValueChange={(value) => {
                  if (value) setLanguage(value as Locale | "none");
                }}
                items={languageItems}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">{tc("none")}</SelectItem>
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
              {pending ? tc("saving") : tc("create")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
