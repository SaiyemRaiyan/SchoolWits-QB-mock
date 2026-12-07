/**
 * The sign-in providers this server offers: those whose settings are present.
 */
import type { Config } from "../../../config.js";
import { googleProvider } from "./google.js";
import type { AuthProvider, Fetch } from "./provider.js";

export function configuredProviders(config: Config, fetchImpl: Fetch = fetch): Map<string, AuthProvider> {
  const providers = new Map<string, AuthProvider>();
  if (config.GOOGLE_CLIENT_ID && config.GOOGLE_CLIENT_SECRET) {
    providers.set("google", googleProvider(config.GOOGLE_CLIENT_ID, config.GOOGLE_CLIENT_SECRET, fetchImpl));
  }
  return providers;
}
