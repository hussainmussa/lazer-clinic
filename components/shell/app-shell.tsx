"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo } from "./logo";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Nav } from "./nav";
import { LanguageSwitcher } from "./language-switcher";
import { UserMenu } from "./user-menu";
import { rtlLocales } from "@/i18n/config";
import type { Locale, Staff } from "@/types/database";

export function AppShell({
  staff,
  children,
}: {
  staff: Staff;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const t = useTranslations();
  const locale = useLocale() as Locale;
  const isRtl = rtlLocales.includes(locale);

  return (
    <div className="flex min-h-screen">
      {/* Desktop sidebar — sticky & full-height so the menu stays in view no
          matter how far the page (e.g. a long chat) scrolls. */}
      <aside className="hidden w-64 shrink-0 flex-col border-e bg-card/80 backdrop-blur md:flex md:sticky md:top-0 md:h-screen md:self-start">
        <div className="flex h-16 items-center gap-2.5 border-b px-5">
          <Logo className="size-9 text-sm" />
          <span className="font-heading text-sm font-bold leading-tight tracking-tight">
            {t("common.appName")}
          </span>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-3 py-4">
          <Nav role={staff.role} />
        </div>
        <div className="border-t px-5 py-3">
          <p className="text-[0.7rem] font-medium text-muted-foreground/70">
            {t("common.appName")}
          </p>
        </div>
      </aside>

      {/* Main column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-2 border-b bg-background/95 px-4 backdrop-blur supports-backdrop-filter:bg-background/60 md:px-6">
          <div className="flex items-center gap-2">
            <Sheet open={open} onOpenChange={setOpen}>
              <SheetTrigger
                render={
                  <Button
                    variant="ghost"
                    size="icon"
                    className="md:hidden"
                    aria-label={t("nav.menu")}
                  >
                    <Menu className="size-5" />
                  </Button>
                }
              />
              <SheetContent side={isRtl ? "right" : "left"} className="w-72 p-0">
                <SheetHeader>
                  <SheetTitle className="flex items-center gap-2.5">
                    <Logo />
                    {t("common.appName")}
                  </SheetTitle>
                </SheetHeader>
                <div className="px-3 pb-4">
                  <Nav role={staff.role} onNavigate={() => setOpen(false)} />
                </div>
              </SheetContent>
            </Sheet>
            <span className="font-heading text-sm font-semibold md:hidden">
              {t("common.appName")}
            </span>
          </div>

          <div className="flex items-center gap-1">
            <LanguageSwitcher />
            <UserMenu staff={staff} />
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 md:px-6 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
