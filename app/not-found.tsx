import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Compass } from "lucide-react";
import { Button } from "@/components/ui/button";

export default async function NotFound() {
  const t = await getTranslations("errors");

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-8 text-center">
      <div className="rounded-full bg-muted p-3 text-muted-foreground">
        <Compass className="size-6" />
      </div>
      <div className="space-y-1">
        <h1 className="text-lg font-medium">{t("notFoundTitle")}</h1>
        <p className="mx-auto max-w-sm text-sm text-muted-foreground">
          {t("notFoundDescription")}
        </p>
      </div>
      <Button render={<Link href="/" />}>{t("goHome")}</Button>
    </div>
  );
}
