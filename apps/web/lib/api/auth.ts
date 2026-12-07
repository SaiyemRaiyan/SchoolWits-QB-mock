/* =====================================================================
   Signing in, through the API (apps/api/src/modules/auth). The session is an
   httpOnly cookie on backend.schoolwits.com: this file never sees it.
   ===================================================================== */
import { API_URL } from "@/config/api";

import { getJson, sendJson } from "./client";

export type Me = {
  user: { id: string; email: string; name: string; avatarUrl: string } | null;
  roles: string[];
  admin: boolean;
};

/** Fired after signing out, so every useAuth() on the page reads again. */
export const AUTH_CHANGED = "sw:auth-changed";

export function getMe(): Promise<Me> {
  return getJson<Me>("/api/auth/me");
}

/**
 * Leaves for Google and comes back to this page. `returnTo` must be one of the
 * site's own addresses; the API sends anything else to the home page.
 */
export function signInWithGoogle(returnTo?: string) {
  const target = returnTo || window.location.href.split("#")[0]!;
  // A full page load to the API (another origin), not a page of this site.
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.href = `${API_URL}/api/auth/google/start?returnTo=${encodeURIComponent(target)}`;
}

export async function signOut() {
  await sendJson("POST", "/api/auth/logout");
  window.dispatchEvent(new Event(AUTH_CHANGED));
}
