"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { changeLocale } from "@/app/actions/preferences";
import { localeNames } from "@/i18n/config";
import type { Locale } from "@/types/database";

const LANGUAGES: Locale[] = ["en", "he", "ar"];

export function LanguageSetting() {
  const t = useTranslations("settings");
  const locale = useLocale() as Locale;
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const items: Record<string, string> = Object.fromEntries(
    LANGUAGES.map((l) => [l, localeNames[l]]),
  );

  return (
    <Select
      value={locale}
      disabled={pending}
      items={items}
      onValueChange={(value) => {
        if (!value || value === locale) return;
        startTransition(async () => {
          await changeLocale(value as Locale);
          toast.success(t("languageSaved"));
          router.refresh();
        });
      }}
    >
      <SelectTrigger className="w-full sm:w-64">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {LANGUAGES.map((l) => (
          <SelectItem key={l} value={l}>
            {localeNames[l]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
