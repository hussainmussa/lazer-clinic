"use client";

import { useMemo, useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { treatmentField } from "@/lib/treatments";
import { Banknote, Clock, Pencil, Plus, Search, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "next/navigation";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { EmptyState } from "@/components/shared/empty-state";
import { cn } from "@/lib/utils";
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
  "body-muscle-toning",
  "fat-reduction",
  "cellulite-skin-tightening",
  "active-acne-treatment",
  "rf-microneedling",
  "hydrafacial",
  "fotona-4d-facelift",
  "stretch-mark-treatment",
  "feminine-rejuvenation",
  "anti-snoring-nightlase",
]);

type CategoryKey =
  | "hairRemoval"
  | "vascular"
  | "nail"
  | "skin"
  | "pigmentation"
  | "body"
  | "facial"
  | "acne"
  | "other";

/**
 * Display-only category derived from the treatment — the schema has no
 * category column, so this is a presentational grouping for the cards.
 */
function deriveCategory(tr: Treatment): CategoryKey {
  const s = tr.slug.toLowerCase();
  // Laser hair-removal treatments don't carry "hair" in their slug, so detect
  // them by name or by the laser-<area> slug convention.
  if (
    tr.name_en.includes("Hair Removal") ||
    (s.startsWith("laser-") && /face|neck|chest|legs?|bikini|underarm/.test(s))
  )
    return "hairRemoval";
  if (/muscle|sculpt|fat|cellulite|contour|tighten|stretch|body/.test(s))
    return "body";
  if (s.includes("scar")) return "skin";
  if (s.includes("acne")) return "acne";
  if (/hydra|facial|facelift|microneedling|rejuven|brighten|4d/.test(s))
    return "facial";
  if (s.includes("ingrown")) return "skin";
  if (s.includes("vascular") || s.includes("vein") || s.includes("rosacea"))
    return "vascular";
  if (s.includes("nail") || s.includes("fungus")) return "nail";
  if (s.includes("wart") || s.includes("lesion") || s.includes("mole") || s.includes("tag"))
    return "skin";
  if (s.includes("pigment") || s.includes("spot") || s.includes("melasma") || s.includes("sun"))
    return "pigmentation";
  if (s.includes("hair")) return "hairRemoval";
  return "other";
}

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

  const [query, setQuery] = useState("");
  const [dialog, setDialog] = useState<{ treatment: Treatment | null } | null>(
    null,
  );
  const [deleting, setDeleting] = useState<Treatment | null>(null);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return treatments;
    return treatments.filter(
      (tr) =>
        tr.name_en.toLowerCase().includes(q) ||
        tr.name_he.toLowerCase().includes(q) ||
        tr.name_ar.toLowerCase().includes(q),
    );
  }, [treatments, query]);

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 start-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("searchPlaceholder")}
            className="ps-8"
            aria-label={tc("search")}
          />
        </div>
        {canWrite ? (
          <Button onClick={() => setDialog({ treatment: null })}>
            <Plus />
            {t("addTreatment")}
          </Button>
        ) : null}
      </div>

      {treatments.length === 0 ? (
        <EmptyState icon={Sparkles} title={t("empty")} />
      ) : rows.length === 0 ? (
        <EmptyState icon={Search} title={t("emptySearch")} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((tr) => {
            const category = deriveCategory(tr);
            const description = treatmentField(tr, "description", locale);
            return (
              <Card
                key={tr.id}
                className={cn(
                  "group/treatment transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg",
                  !tr.active && "opacity-70",
                )}
              >
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <Badge className="bg-accent text-accent-foreground">
                      {t(`category.${category}`)}
                    </Badge>
                    <div className="flex shrink-0 items-center gap-1.5">
                      {NEW_SLUGS.has(tr.slug) ? (
                        <Badge className="bg-brand-gradient text-white">
                          {tc("new")}
                        </Badge>
                      ) : null}
                      {!tr.active ? (
                        <Badge variant="outline" className="text-muted-foreground">
                          {t("inactive")}
                        </Badge>
                      ) : null}
                    </div>
                  </div>
                  <CardTitle className="text-base leading-snug">
                    {tr[`name_${locale}`]}
                  </CardTitle>
                </CardHeader>

                <CardContent className="flex flex-1 flex-col gap-3">
                  <div className="flex flex-wrap gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-muted px-2 py-1 text-xs font-medium text-muted-foreground tabular-nums">
                      <Clock className="size-3.5" />
                      {tr.duration_min} {tc("minutes")}
                    </span>
                    {tr.price_range ? (
                      <span className="inline-flex items-center gap-1.5 rounded-lg bg-muted px-2 py-1 text-xs font-medium text-muted-foreground tabular-nums">
                        <Banknote className="size-3.5" />
                        {tr.price_range}
                      </span>
                    ) : null}
                  </div>
                  {description ? (
                    <p className="line-clamp-2 text-sm text-muted-foreground">
                      {description}
                    </p>
                  ) : null}
                </CardContent>

                {canWrite ? (
                  <CardFooter className="justify-between">
                    <ActiveToggle id={tr.id} active={tr.active} />
                    <div className="flex gap-1">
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
                  </CardFooter>
                ) : null}
              </Card>
            );
          })}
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

function ActiveToggle({ id, active }: { id: string; active: boolean }) {
  const t = useTranslations("treatments");
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-muted-foreground">
      <Switch
        checked={active}
        disabled={pending}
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
      {active ? t("active") : t("inactive")}
    </label>
  );
}
