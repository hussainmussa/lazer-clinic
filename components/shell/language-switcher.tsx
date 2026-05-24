"use client";

import { useTransition } from "react";
import { useLocale } from "next-intl";
import { useRouter } from "next/navigation";
import { Check, Globe } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { changeLocale } from "@/app/actions/preferences";
import { locales, localeNames } from "@/i18n/config";
import type { Locale } from "@/types/database";

export function LanguageSwitcher() {
  const active = useLocale() as Locale;
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function select(locale: Locale) {
    if (locale === active) return;
    startTransition(async () => {
      await changeLocale(locale);
      // Re-render server components so messages + dir update everywhere.
      router.refresh();
    });
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button variant="ghost" size="icon" aria-label="Language" disabled={pending}>
            <Globe className="size-4" />
          </Button>
        }
      />
      <DropdownMenuContent align="end" className="w-44">
        {locales.map((locale) => (
          <DropdownMenuItem key={locale} onClick={() => select(locale)}>
            <span className="flex-1">{localeNames[locale]}</span>
            {locale === active ? <Check className="size-4" /> : null}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
