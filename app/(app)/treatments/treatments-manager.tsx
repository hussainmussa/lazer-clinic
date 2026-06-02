"use client";

import { useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Pencil, Plus, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { EmptyState } from "@/components/shared/empty-state";
import { toggleTreatmentActive } from "./actions";
import { TreatmentDialog } from "./treatment-dialog";
import { DeleteTreatmentDialog } from "./delete-treatment-dialog";
import type { Locale, Treatment } from "@/types/database";

// Treatments to flag with a "New" badge (recently added from the device docs).
const NEW_SLUGS = new Set([
  "vascular-leg-veins",
  "ingrown-hairs-pfb",
  "nail-fungus",
  "wart-removal",
]);

export function TreatmentsManager({
  treatments,
  canWrite,
}: {
  treatments: Treatment[];
  canWrite: boolean;
}) {
  const t = useTranslations("treatments");
  const tc = useTranslations("common");
  const locale = useLocale() as Locale;

  const [dialog, setDialog] = useState<{ treatment: Treatment | null } | null>(
    null,
  );
  const [deleting, setDeleting] = useState<Treatment | null>(null);

  return (
    <div className="space-y-4">
      {canWrite ? (
        <div className="flex justify-end">
          <Button onClick={() => setDialog({ treatment: null })}>
            <Plus />
            {t("addTreatment")}
          </Button>
        </div>
      ) : null}

      {treatments.length === 0 ? (
        <EmptyState icon={Sparkles} title={t("empty")} />
      ) : (
        <div className="rounded-xl border">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>{t("columnName")}</TableHead>
                <TableHead>{t("columnDuration")}</TableHead>
                <TableHead>{t("columnPrice")}</TableHead>
                <TableHead>{t("columnActive")}</TableHead>
                {canWrite ? (
                  <TableHead className="text-end">{tc("actions")}</TableHead>
                ) : null}
              </TableRow>
            </TableHeader>
            <TableBody>
              {treatments.map((tr) => (
                <TableRow key={tr.id}>
                  <TableCell className="font-medium">
                    <span className="inline-flex items-center gap-2">
                      {tr[`name_${locale}`]}
                      {NEW_SLUGS.has(tr.slug) ? (
                        <Badge className="bg-primary/10 text-primary">
                          {tc("new")}
                        </Badge>
                      ) : null}
                    </span>
                  </TableCell>
                  <TableCell className="text-muted-foreground tabular-nums">
                    {tr.duration_min} {tc("minutes")}
                  </TableCell>
                  <TableCell className="text-muted-foreground tabular-nums">
                    {tr.price_range ?? "—"}
                  </TableCell>
                  <TableCell>
                    <ActiveToggle
                      id={tr.id}
                      active={tr.active}
                      disabled={!canWrite}
                    />
                  </TableCell>
                  {canWrite ? (
                    <TableCell className="text-end">
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={t("editTreatment")}
                          onClick={() => setDialog({ treatment: tr })}
                        >
                          <Pencil />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={t("deleteTreatment")}
                          onClick={() => setDeleting(tr)}
                        >
                          <Trash2 />
                        </Button>
                      </div>
                    </TableCell>
                  ) : null}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {canWrite ? (
        <>
          <TreatmentDialog
            open={dialog !== null}
            treatment={dialog?.treatment ?? null}
            onOpenChange={(next) => {
              if (!next) setDialog(null);
            }}
          />
          <DeleteTreatmentDialog
            treatment={deleting}
            onOpenChange={(next) => {
              if (!next) setDeleting(null);
            }}
          />
        </>
      ) : null}
    </div>
  );
}

function ActiveToggle({
  id,
  active,
  disabled,
}: {
  id: string;
  active: boolean;
  disabled: boolean;
}) {
  const t = useTranslations("treatments");
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <Switch
      checked={active}
      disabled={disabled || pending}
      aria-label={t("active")}
      onCheckedChange={(checked) => {
        startTransition(async () => {
          const result = await toggleTreatmentActive(id, checked);
          if (result.error) {
            toast.error(result.error);
            return;
          }
          router.refresh();
        });
      }}
    />
  );
}
