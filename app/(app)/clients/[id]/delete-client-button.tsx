"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Trash2 } from "lucide-react";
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
import { deleteClient } from "../actions";

/**
 * Admin-only "Delete client" action with a confirmation dialog. The server
 * action enforces the admin check too; this just gates the affordance.
 */
export function DeleteClientButton({ id, name }: { id: string; name: string }) {
  const t = useTranslations("clientDetail");
  const tc = useTranslations("common");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  function onConfirm() {
    startTransition(async () => {
      const result = await deleteClient(id);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(t("clientDeleted"));
      setOpen(false);
      router.push("/clients");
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
            <Trash2 />
            {t("deleteClient")}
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
