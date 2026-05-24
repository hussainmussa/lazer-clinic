"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Rendered by every route's error.tsx. Receives the Next.js error boundary
 * props so the user can retry without a full reload.
 */
export function ErrorState({
  error,
  reset,
}: {
  error?: Error & { digest?: string };
  reset?: () => void;
}) {
  const t = useTranslations("errors");
  const tc = useTranslations("common");

  useEffect(() => {
    if (error) console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 p-8 text-center">
      <div className="rounded-full bg-destructive/10 p-3 text-destructive">
        <TriangleAlert className="size-6" />
      </div>
      <div className="space-y-1">
        <h2 className="text-lg font-medium">{t("title")}</h2>
        <p className="mx-auto max-w-sm text-sm text-muted-foreground">
          {t("description")}
        </p>
      </div>
      {reset ? <Button onClick={() => reset()}>{tc("retry")}</Button> : null}
    </div>
  );
}
