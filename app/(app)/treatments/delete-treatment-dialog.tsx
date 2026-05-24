"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { deleteTreatment } from "./actions";
import type { Locale, Treatment } from "@/types/database";

export function DeleteTreatmentDialog({
  treatment,
  onOpenChange,
}: {
  treatment: Treatment | null;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("treatments");
  const tc = useTranslations("common");
  const locale = useLocale() as Locale;
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function onConfirm() {
    if (!treatment) return;
    startTransition(async () => {
      const result = await deleteTreatment(treatment.id);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(t("deleted"));
      onOpenChange(false);
      router.refresh();
    });
  }

  return (
    <Dialog open={treatment !== null} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("deleteTreatment")}</DialogTitle>
          <DialogDescription>
            {treatment
              ? t("deleteConfirm", { name: treatment[`name_${locale}`] })
              : null}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" type="button" />}>
            {tc("cancel")}
          </DialogClose>
          <Button variant="destructive" onClick={onConfirm} disabled={pending}>
            {pending ? tc("saving") : tc("delete")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
