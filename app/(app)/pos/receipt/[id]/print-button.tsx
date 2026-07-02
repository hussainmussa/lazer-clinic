"use client";

import { Printer } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

/** Client-only print trigger — the receipt itself is server-rendered. */
export function PrintButton() {
  const t = useTranslations("pos");
  return (
    <Button variant="outline" onClick={() => window.print()} className="print:hidden">
      <Printer />
      {t("print")}
    </Button>
  );
}
