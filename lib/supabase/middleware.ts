import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@/types/database";

/** Paths that do not require an authenticated session. */
const PUBLIC_PATHS = ["/login", "/welcome", "/welcome/ar", "/timeclock"];

/**
 * Customer-facing marketing domain(s). Requests to these hosts are served the
 * public brochure (`/welcome`) instead of the staff admin app — so the apex of
 * silkytouchbyhaia.com shows the clinic's website, while the CRM stays on the
 * Vercel app domain.
 */
const MARKETING_HOSTS = ["silkytouchbyhaia.com", "www.silkytouchbyhaia.com"];
/**
 * Path prefixes that bypass session auth. The Twilio webhook is called by
 * Twilio (no session); the send endpoint and cron jobs are each guarded by
 * their own shared secret.
 */
const PUBLIC_PREFIXES = [
  "/api/webhook",
  "/api/send-whatsapp",
  "/api/cron",
];

/**
 * Refreshes the Supabase auth session on every request and gates access:
 * unauthenticated users are redirected to /login, and authenticated users are
 * bounced away from /login. The active-staff check happens in the (app) layout
 * so it can sign the user out and surface an error.
 */
export async function updateSession(request: NextRequest) {
  // Marketing domain → always serve the public brochure, never the admin app.
  // (Static assets like the logo are already excluded by the matcher config.)
  const host = (request.headers.get("host") ?? "").toLowerCase();
  if (MARKETING_HOSTS.includes(host)) {
    const p = request.nextUrl.pathname;
    // Arabic landing: /ar → /welcome/ar (already-rewritten path passes through).
    if (p === "/ar" || p === "/welcome/ar") {
      if (p === "/welcome/ar") return NextResponse.next({ request });
      const url = request.nextUrl.clone();
      url.pathname = "/welcome/ar";
      return NextResponse.rewrite(url);
    }
    if (p === "/welcome") {
      return NextResponse.next({ request });
    }
    const url = request.nextUrl.clone();
    url.pathname = "/welcome";
    return NextResponse.rewrite(url);
  }

  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // IMPORTANT: do not run any code between createServerClient and getUser().
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const path = request.nextUrl.pathname;
  const isPublic =
    PUBLIC_PATHS.includes(path) ||
    PUBLIC_PREFIXES.some((p) => path.startsWith(p));

  if (!user && !isPublic) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  if (user && path === "/login") {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    return NextResponse.redirect(url);
  }

  return supabaseResponse;
}
