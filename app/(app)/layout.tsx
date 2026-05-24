import { getSessionStaff } from "@/lib/auth";
import { UserProvider } from "@/components/providers/user-provider";
import { AppShell } from "@/components/shell/app-shell";
import { AccountInactive } from "@/components/account-inactive";

/**
 * Gate for every authenticated page. The middleware guarantees there is a
 * session; here we confirm the user is *active staff*. Anyone who isn't is
 * signed out (client-side, to clear cookies) and bounced to /login.
 */
export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const staff = await getSessionStaff();

  if (!staff || !staff.active) {
    return <AccountInactive />;
  }

  return (
    <UserProvider staff={staff}>
      <AppShell staff={staff}>{children}</AppShell>
    </UserProvider>
  );
}
