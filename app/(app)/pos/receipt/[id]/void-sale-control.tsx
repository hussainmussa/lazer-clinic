"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Ban } from "lucide-react";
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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { voidSale } from "../../actions";

/** Admin-only. Voids a completed sale (keeps its receipt number, shows VOID). */
export function VoidSaleControl({ saleId }: { saleId: string }) {
  const t = useTranslations("pos");
  const tc = useTranslations("common");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [pending, startTransition] = useTransition();

  function onConfirm() {
    startTransition(async () => {
      const result = await voidSale(saleId, reason);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(t("voided"));
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button
        variant="destructive"
        size="sm"
        className="print:hidden"
        onClick={() => setOpen(true)}
      >
        <Ban />
        {t("voidSale")}
      </Button>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("voidSale")}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-2">
          <Label>{t("voidReason")}</Label>
          <Textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={3}
          />
        </div>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" type="button" />}>
            {tc("cancel")}
          </DialogClose>
          <Button variant="destructive" onClick={onConfirm} disabled={pending}>
            {pending ? tc("saving") : t("voidSale")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
