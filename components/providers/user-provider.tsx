"use client";

import { createContext, useContext } from "react";
import type { Role, Staff, Locale } from "@/types/database";

interface UserContextValue {
  staff: Staff;
}

const UserContext = createContext<UserContextValue | null>(null);

/**
 * Makes the signed-in staff member (role + preferred_language + profile)
 * available to every client component. Populated by the (app) layout, which
 * has already verified the user is active staff.
 */
export function UserProvider({
  staff,
  children,
}: {
  staff: Staff;
  children: React.ReactNode;
}) {
  return (
    <UserContext.Provider value={{ staff }}>{children}</UserContext.Provider>
  );
}

export function useUser(): Staff {
  const ctx = useContext(UserContext);
  if (!ctx) {
    throw new Error("useUser must be used within a UserProvider");
  }
  return ctx.staff;
}

export function useRole(): Role {
  return useUser().role;
}

export function usePreferredLanguage(): Locale {
  return useUser().preferred_language;
}
