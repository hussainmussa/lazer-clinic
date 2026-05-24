import { getTranslations } from "next-intl/server";
import { Sparkles } from "lucide-react";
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
  const tc = await getTranslations("common");
  const initialError = KNOWN_ERRORS.includes(error as LoginError)
    ? (error as LoginError)
    : undefined;

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-muted/30 p-4">
      <div className="absolute end-4 top-4">
        <LanguageSwitcher />
      </div>
      <div className="w-full max-w-sm space-y-6 rounded-xl border bg-card p-6 shadow-sm">
        <div className="space-y-2 text-center">
          <div className="mx-auto flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Sparkles className="size-6" />
          </div>
          <h1 className="font-heading text-lg font-semibold">
            {tc("appName")}
          </h1>
          <p className="text-sm text-muted-foreground">{t("subtitle")}</p>
        </div>
        <LoginForm initialError={initialError} />
      </div>
    </div>
  );
}
