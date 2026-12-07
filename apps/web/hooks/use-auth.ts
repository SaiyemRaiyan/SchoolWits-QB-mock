"use client";

import { useEffect, useState } from "react";

import { AUTH_CHANGED, getMe } from "@/lib/api";

export type AuthUser = {
  email: string;
  /** Display name and picture come from the sign-in provider (Google). */
  name: string;
  avatarUrl: string;
};

export type AuthState = {
  user: AuthUser | null;
  admin: boolean;
  loading: boolean;
};

/**
 * Who is signed in, and are they an admin, as the API says (/api/auth/me).
 * Gates UI only: every admin request is checked again by the API.
 *
 * Signing in leaves the page and comes back, so it reads on load. Signing out
 * fires AUTH_CHANGED, and coming back to the tab reads again, so a session
 * ended elsewhere does not linger on screen.
 */
export function useAuth(): AuthState {
  const [state, setState] = useState<AuthState>({ user: null, admin: false, loading: true });

  useEffect(() => {
    let alive = true;

    const read = () =>
      getMe().then(
        (me) =>
          alive &&
          setState({
            user: me.user ? { email: me.user.email, name: me.user.name || me.user.email, avatarUrl: me.user.avatarUrl } : null,
            admin: me.admin,
            loading: false,
          }),
        () => alive && setState({ user: null, admin: false, loading: false }),
      );

    void read();
    const onVisible = () => document.visibilityState === "visible" && void read();
    window.addEventListener(AUTH_CHANGED, read);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      window.removeEventListener(AUTH_CHANGED, read);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  return state;
}
