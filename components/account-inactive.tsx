"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

/**
 * Shown when an authenticated user has no active staff row (e.g. deactivated
 * mid-session). Signs them out client-side — which actually clears the auth
 * cookies — then sends them to /login with an error. Doing the sign-out here
 * (rather than in a Server Component) avoids a redirect loop with the
 * middleware, which only checks for a session.
 */
export function AccountInactive() {
  const router = useRouter();
  const t = useTranslations("auth");

  useEffect(() => {
    const supabase = createClient();
    supabase.auth
      .signOut()
      .finally(() => router.replace("/login?error=inactive"));
  }, [router]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 p-8 text-center text-muted-foreground">
      <Loader2 className="size-6 animate-spin" />
      <p className="max-w-sm text-sm">{t("errorInactive")}</p>
    </div>
  );
}
