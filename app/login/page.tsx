import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { LoginForm } from "./login-form";
import { LanguageSwitcher } from "@/components/shell/language-switcher";
import type { LoginError } from "./actions";

const KNOWN_ERRORS: LoginError[] = ["invalid", "notStaff", "inactive", "generic"];

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const t = await getTranslations("auth");
  const initialError = KNOWN_ERRORS.includes(error as LoginError)
    ? (error as LoginError)
    : undefined;

  return (
    <div className="relative flex min-h-screen">
      <div className="absolute end-4 top-4 z-10">
        <LanguageSwitcher />
      </div>

      {/* Brand panel (desktop only) — the real Silky Touch logo on a soft, light
          backdrop that suits its delicate line-art. */}
      <div className="relative hidden w-1/2 flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-accent/60 via-background to-background p-12 lg:flex">
        <Image
          src="/silky-touch-logo.png"
          alt="Silky Touch by Haia"
          width={1496}
          height={1274}
          priority
          className="h-auto w-[22rem] max-w-full"
        />
        <p className="mt-4 max-w-sm text-center text-sm text-muted-foreground">
          {t("subtitle")}
        </p>
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-24 -end-24 size-72 rounded-full bg-primary/10 blur-3xl"
        />
      </div>

      {/* Form side */}
      <div className="flex w-full flex-col items-center justify-center bg-background p-6 lg:w-1/2">
        <div className="w-full max-w-sm space-y-6">
          <div className="flex flex-col items-center lg:hidden">
            <Image
              src="/silky-touch-logo.png"
              alt="Silky Touch by Haia"
              width={1496}
              height={1274}
              priority
              className="h-auto w-44"
            />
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
