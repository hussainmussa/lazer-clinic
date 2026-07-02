"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Pencil } from "lucide-react";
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
import { updateClientProfile } from "../actions";
import type { Client, ClientStatus, Locale } from "@/types/database";

const STATUSES: ClientStatus[] = ["new", "active", "booked", "completed"];
const LANGUAGES: Locale[] = ["en", "he", "ar"];

export function EditProfileDialog({ client }: { client: Client }) {
  const t = useTranslations("clientDetail");
  const tcl = useTranslations("clients");
  const tc = useTranslations("common");
  const tl = useTranslations("languages");
  const router = useRouter();

  const [open, setOpen] = useState(false);
  const [name, setName] = useState(client.name ?? "");
  const [phone, setPhone] = useState(client.phone);
  const [fitzpatrick, setFitzpatrick] = useState(client.fitzpatrick_type ?? "");
  const [status, setStatus] = useState<ClientStatus>(client.status);
  const [language, setLanguage] = useState<Locale | "none">(
    client.preferred_language ?? "none",
  );
  const [gender, setGender] = useState<"male" | "female" | "none">(
    client.gender ?? "none",
  );
  const [pending, startTransition] = useTransition();

  const statusItems: Record<string, string> = {
    new: tcl("status.new"),
    active: tcl("status.active"),
    booked: tcl("status.booked"),
    completed: tcl("status.completed"),
  };
  const languageItems: Record<string, string> = {
    none: tc("none"),
    en: tl("en"),
    he: tl("he"),
    ar: tl("ar"),
  };

  function resetToClient() {
    setName(client.name ?? "");
    setPhone(client.phone);
    setFitzpatrick(client.fitzpatrick_type ?? "");
    setStatus(client.status);
    setLanguage(client.preferred_language ?? "none");
    setGender(client.gender ?? "none");
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) return;

    startTransition(async () => {
      const result = await updateClientProfile(client.id, {
        name: name.trim(),
        phone: phone.trim(),
        status,
        preferred_language: language === "none" ? null : language,
        fitzpatrick_type: fitzpatrick.trim() || null,
        gender: gender === "none" ? null : gender,
      });

      if (result.error) {
        toast.error(result.error);
        return;
      }

      toast.success(t("profileSaved"));
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) resetToClient();
      }}
    >
      <DialogTrigger
        render={
          <Button variant="outline">
            <Pencil />
            {t("editProfile")}
          </Button>
        }
      />
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("editProfile")}</DialogTitle>
        </DialogHeader>

        <form onSubmit={onSubmit} className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="edit-client-name">{t("fullName")}</Label>
            <Input
              id="edit-client-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="edit-client-phone">{t("phone")}</Label>
            <Input
              id="edit-client-phone"
              type="tel"
              dir="ltr"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="edit-client-fitz">
              {t("fitzpatrickType")}{" "}
              <span className="text-xs font-normal text-muted-foreground">
                ({tc("optional")})
              </span>
            </Label>
            <Input
              id="edit-client-fitz"
              value={fitzpatrick}
              onChange={(e) => setFitzpatrick(e.target.value)}
              placeholder="I–VI"
            />
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label>{t("status")}</Label>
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
                      {tcl(`status.${s}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-2">
              <Label>{t("preferredLanguage")}</Label>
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

            <div className="grid gap-2">
              <Label>{t("gender")}</Label>
              <Select
                value={gender}
                onValueChange={(value) => {
                  if (value) setGender(value as "male" | "female" | "none");
                }}
                items={{
                  none: tc("none"),
                  female: t("genderFemale"),
                  male: t("genderMale"),
                }}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">{tc("none")}</SelectItem>
                  <SelectItem value="female">{t("genderFemale")}</SelectItem>
                  <SelectItem value="male">{t("genderMale")}</SelectItem>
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
