"use client";

import { useState, useTransition } from "react";
import { useLocale } from "next-intl";
import { useRouter } from "next/navigation";
import { Check, Globe, Loader2 } from "lucide-react";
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
  const [target, setTarget] = useState<Locale | null>(null);

  function select(locale: Locale) {
    if (locale === active) return;
    setTarget(locale);
    startTransition(async () => {
      await changeLocale(locale);
      // Re-render server components so messages + dir update everywhere.
      router.refresh();
    });
  }

  return (
    <>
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

      {/* Full-screen loading while messages + text direction re-render. */}
      {pending ? (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-background/70 backdrop-blur-sm"
          role="status"
          aria-busy="true"
          aria-live="polite"
        >
          <div className="flex flex-col items-center gap-3 rounded-2xl border bg-card px-8 py-6 shadow-2xl">
            <Loader2 className="size-7 animate-spin text-primary" />
            <span className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
              <Globe className="size-4" />
              {localeNames[target ?? active]}
            </span>
          </div>
        </div>
      ) : null}
    </>
  );
}
