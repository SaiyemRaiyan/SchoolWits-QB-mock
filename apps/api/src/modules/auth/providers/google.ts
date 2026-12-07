/**
 * Sign in with Google: OpenID Connect, authorization code flow, with PKCE,
 * state and nonce.
 *
 * The ID token comes straight from Google's token endpoint over TLS, in
 * exchange for our client secret, so its signature need not be checked
 * (OpenID Connect Core 3.1.3.7, step 6). Its claims are still checked:
 * issuer, audience, expiry and nonce.
 */
import { createHash, randomBytes } from "node:crypto";

import type { AuthProvider, Fetch, Identity, StartedSignIn } from "./provider.js";

const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const ISSUERS = new Set(["https://accounts.google.com", "accounts.google.com"]);

export const random = () => randomBytes(32).toString("base64url");

export function googleProvider(clientId: string, clientSecret: string, fetchImpl: Fetch = fetch): AuthProvider {
  return {
    id: "google",

    start(redirectUri): StartedSignIn {
      const state = random();
      const verifier = random();
      const nonce = random();
      const url = new URL(AUTH_URL);
      url.search = new URLSearchParams({
        client_id: clientId,
        redirect_uri: redirectUri,
        response_type: "code",
        scope: "openid email profile",
        state,
        nonce,
        code_challenge: createHash("sha256").update(verifier).digest("base64url"),
        code_challenge_method: "S256",
        prompt: "select_account",
      }).toString();
      return { url: url.toString(), state, verifier, nonce };
    },

    async callback({ code, redirectUri, verifier, nonce }): Promise<Identity> {
      const res = await fetchImpl(TOKEN_URL, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          grant_type: "authorization_code",
          code,
          redirect_uri: redirectUri,
          client_id: clientId,
          client_secret: clientSecret,
          code_verifier: verifier,
        }),
      });
      if (!res.ok) throw new Error(`Google refused the code (${res.status})`);
      const { id_token } = (await res.json()) as { id_token?: string };
      if (!id_token) throw new Error("Google sent no ID token");

      const claims = decodeJwtPayload(id_token);
      if (!ISSUERS.has(String(claims.iss))) throw new Error("ID token: wrong issuer");
      if (claims.aud !== clientId) throw new Error("ID token: not for this app");
      if (typeof claims.exp !== "number" || claims.exp * 1000 < Date.now()) throw new Error("ID token: expired");
      if (claims.nonce !== nonce) throw new Error("ID token: wrong nonce");
      if (typeof claims.sub !== "string" || !claims.sub) throw new Error("ID token: no subject");
      if (typeof claims.email !== "string" || !claims.email) throw new Error("ID token: no email");

      return {
        provider: "google",
        providerUserId: claims.sub,
        email: claims.email.toLowerCase(),
        emailVerified: claims.email_verified === true,
        name: typeof claims.name === "string" ? claims.name : "",
        avatarUrl: typeof claims.picture === "string" ? claims.picture : "",
      };
    },
  };
}

function decodeJwtPayload(jwt: string): Record<string, unknown> {
  const part = jwt.split(".")[1];
  if (!part) throw new Error("ID token: malformed");
  try {
    return JSON.parse(Buffer.from(part, "base64url").toString("utf8")) as Record<string, unknown>;
  } catch {
    throw new Error("ID token: malformed");
  }
}
