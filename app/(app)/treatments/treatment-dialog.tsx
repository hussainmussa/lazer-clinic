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
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { createTreatment, updateTreatment } from "./actions";
import type { Treatment } from "@/types/database";

export function TreatmentDialog({
  open,
  treatment,
  onOpenChange,
}: {
  open: boolean;
  treatment: Treatment | null;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("treatments");
  const tc = useTranslations("common");
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const [nameEn, setNameEn] = useState("");
  const [nameHe, setNameHe] = useState("");
  const [nameAr, setNameAr] = useState("");
  const [description, setDescription] = useState("");
  const [duration, setDuration] = useState("");
  const [priceRange, setPriceRange] = useState("");
  const [idealFor, setIdealFor] = useState("");
  const [contra, setContra] = useState("");
  const [prep, setPrep] = useState("");
  const [active, setActive] = useState(true);

  // Re-seed the form each time it opens (create vs. a specific treatment).
  useEffect(() => {
    if (!open) return;
    setNameEn(treatment?.name_en ?? "");
    setNameHe(treatment?.name_he ?? "");
    setNameAr(treatment?.name_ar ?? "");
    setDescription(treatment?.description ?? "");
    setDuration(treatment ? String(treatment.duration_min) : "");
    setPriceRange(treatment?.price_range ?? "");
    setIdealFor(treatment?.ideal_for ?? "");
    setContra(treatment?.contraindications ?? "");
    setPrep(treatment?.prep_instructions ?? "");
    setActive(treatment?.active ?? true);
  }, [open, treatment]);

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!nameEn.trim() || !nameHe.trim() || !nameAr.trim()) return;
    const durationNum = Number.parseInt(duration, 10);
    if (!Number.isFinite(durationNum) || durationNum <= 0) return;

    const input = {
      name_en: nameEn.trim(),
      name_he: nameHe.trim(),
      name_ar: nameAr.trim(),
      description: description.trim(),
      duration_min: durationNum,
      price_range: priceRange.trim() || null,
      ideal_for: idealFor.trim(),
      contraindications: contra.trim(),
      prep_instructions: prep.trim() || null,
      active,
    };

    startTransition(async () => {
      const result = treatment
        ? await updateTreatment(treatment.id, input)
        : await createTreatment(input);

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
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {treatment ? t("editTreatment") : t("addTreatment")}
          </DialogTitle>
        </DialogHeader>

        <form onSubmit={onSubmit} className="grid gap-4">
          <div className="grid gap-2 sm:grid-cols-3">
            <Field label={t("nameEn")}>
              <Input value={nameEn} onChange={(e) => setNameEn(e.target.value)} required />
            </Field>
            <Field label={t("nameHe")}>
              <Input dir="rtl" value={nameHe} onChange={(e) => setNameHe(e.target.value)} required />
            </Field>
            <Field label={t("nameAr")}>
              <Input dir="rtl" value={nameAr} onChange={(e) => setNameAr(e.target.value)} required />
            </Field>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <Field label={t("duration")}>
              <Input
                type="number"
                min={1}
                inputMode="numeric"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                required
              />
            </Field>
            <Field label={t("priceRange")} optional optionalLabel={tc("optional")}>
              <Input
                value={priceRange}
                onChange={(e) => setPriceRange(e.target.value)}
                placeholder="₪500–800"
              />
            </Field>
          </div>

          <Field label={t("description")}>
            <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={2} />
          </Field>
          <Field label={t("idealFor")}>
            <Textarea value={idealFor} onChange={(e) => setIdealFor(e.target.value)} rows={2} />
          </Field>
          <Field label={t("contraindications")}>
            <Textarea value={contra} onChange={(e) => setContra(e.target.value)} rows={2} />
          </Field>
          <Field label={t("prepInstructions")} optional optionalLabel={tc("optional")}>
            <Textarea value={prep} onChange={(e) => setPrep(e.target.value)} rows={2} />
          </Field>

          <div className="flex items-center justify-between rounded-lg border p-3">
            <div className="space-y-0.5">
              <Label htmlFor="treatment-active">{t("active")}</Label>
              <p className="text-xs text-muted-foreground">{t("activeHint")}</p>
            </div>
            <Switch
              id="treatment-active"
              checked={active}
              onCheckedChange={setActive}
            />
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

function Field({
  label,
  optional,
  optionalLabel,
  children,
}: {
  label: string;
  optional?: boolean;
  optionalLabel?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid gap-2">
      <Label>
        {label}
        {optional ? (
          <span className="text-xs font-normal text-muted-foreground">
            ({optionalLabel})
          </span>
        ) : null}
      </Label>
      {children}
    </div>
  );
}
