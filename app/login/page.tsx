import { getTranslations } from "next-intl/server";
import { LoginForm } from "./login-form";
import { LanguageSwitcher } from "@/components/shell/language-switcher";
import { Logo } from "@/components/shell/logo";
import type { LoginError } from "./actions";

const KNOWN_ERRORS: LoginError[] = ["invalid", "notStaff", "inactive", "generic"];

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const t = await getTranslations("auth");
  const tc = await getTranslations("common");
  const initialError = KNOWN_ERRORS.includes(error as LoginError)
    ? (error as LoginError)
    : undefined;

  return (
    <div className="relative flex min-h-screen">
      <div className="absolute end-4 top-4 z-10">
        <LanguageSwitcher />
      </div>

      {/* Brand panel (desktop only) */}
      <div className="relative hidden w-1/2 flex-col justify-between overflow-hidden bg-gradient-to-br from-primary to-violet-500 p-12 text-primary-foreground lg:flex">
        <div className="flex items-center gap-3">
          <span className="inline-flex size-10 items-center justify-center rounded-xl bg-white/20 font-heading text-sm font-bold backdrop-blur">
            ST
          </span>
          <span className="font-heading text-lg font-semibold">
            {tc("appName")}
          </span>
        </div>
        <div className="space-y-3">
          <h2 className="font-heading text-4xl font-semibold leading-tight">
            {tc("appName")}
          </h2>
          <p className="max-w-sm text-primary-foreground/80">{t("subtitle")}</p>
        </div>
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-24 -end-24 size-72 rounded-full bg-white/10 blur-2xl"
        />
      </div>

      {/* Form side */}
      <div className="flex w-full flex-col items-center justify-center bg-background p-6 lg:w-1/2">
        <div className="w-full max-w-sm space-y-6">
          <div className="flex flex-col items-center gap-2 text-center lg:hidden">
            <Logo className="size-11 text-sm" />
          </div>
          <div className="space-y-1 text-center">
            <h1 className="font-heading text-2xl font-semibold">{t("title")}</h1>
            <p className="text-sm text-muted-foreground">{t("subtitle")}</p>
          </div>
          <LoginForm initialError={initialError} />
        </div>
      </div>
    </div>
  );
}
