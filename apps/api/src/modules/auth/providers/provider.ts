/**
 * A way to sign in that sends the browser away and back (OAuth / OpenID
 * Connect). Adding one (GitHub, Apple, Microsoft...) is one file implementing
 * this, plus one line in providers/index.ts. Nothing else changes.
 *
 * Email + password will not redirect, so it will get its own routes; it still
 * ends in an Identity, and everything after that is shared.
 */

/** Who the provider says this person is. */
export type Identity = {
  provider: string;
  /** The provider's own stable id for the person (Google's `sub`). Never the email. */
  providerUserId: string;
  email: string;
  /** Only a verified email may link to an existing account or give admin. */
  emailVerified: boolean;
  name: string;
  avatarUrl: string;
};

/** What start() hands back: where to send the browser, and what to remember until it returns. */
export type StartedSignIn = {
  url: string;
  state: string;
  verifier: string;
  nonce: string;
};

export interface AuthProvider {
  readonly id: string;
  /** Builds the provider's sign-in address, with fresh state, PKCE and nonce. */
  start(redirectUri: string): StartedSignIn;
  /** Trades the code the provider sent back for the person's identity. Throws if anything is off. */
  callback(input: { code: string; redirectUri: string; verifier: string; nonce: string }): Promise<Identity>;
}

/** Fetch, passed in so tests can stand in for the provider. */
export type Fetch = typeof fetch;
