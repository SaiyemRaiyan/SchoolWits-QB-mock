/* =====================================================================
   The one way the site talks to the School Wits API.
   ===================================================================== */
import { API_URL } from "@/config/api";

/** Filters with no value are left out of the query string. */
type Params = Record<string, string | number | undefined | null>;

export async function getJson<T>(path: string, params: Params = {}): Promise<T> {
  const query = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && String(v).trim() !== "") query.set(k, String(v));
  }
  const qs = query.toString();
  const res = await fetch(`${API_URL}${path}${qs ? `?${qs}` : ""}`, {
    // The login cookie goes along once there is one (phase 5); reads ignore it.
    credentials: "include",
    headers: { Accept: "application/json" },
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error || `${path}: the API answered ${res.status}`);
  }
  return (await res.json()) as T;
}
