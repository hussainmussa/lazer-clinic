import { getRequestConfig } from "next-intl/server";
import { getUserLocale } from "@/lib/locale";

/**
 * next-intl request config. We use the "without i18n routing" setup: the locale
 * comes from a cookie (mirrored to staff.preferred_language) rather than a URL
 * segment, which keeps the internal admin URLs clean.
 */
export default getRequestConfig(async () => {
  const locale = await getUserLocale();

  return {
    locale,
    messages: (await import(`../messages/${locale}.json`)).default,
  };
});
