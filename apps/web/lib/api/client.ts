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

/** Reads the API's answer: its JSON, or an Error carrying the API's own message. */
async function answer<T>(res: Response, path: string): Promise<T> {
  if (res.status === 204) return undefined as T;
  const body = (await res.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!res.ok) {
    if (res.status === 401) throw new Error("Your session ended. Sign in again.");
    throw new Error(body?.error || `${path}: the API answered ${res.status}`);
  }
  return body as T;
}

/** A write with a JSON body. The login cookie goes along; the API checks it. */
export async function sendJson<T>(method: "POST" | "PUT" | "DELETE", path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    method,
    credentials: "include",
    headers: { Accept: "application/json", ...(body === undefined ? {} : { "Content-Type": "application/json" }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return answer<T>(res, path);
}

/** Uploads one file as the request body (figures). */
export async function sendFile<T>(path: string, file: Blob): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    method: "POST",
    credentials: "include",
    headers: { Accept: "application/json", "Content-Type": file.type || "application/octet-stream" },
    body: file,
  });
  return answer<T>(res, path);
}

/** A raw body (a piece of an upload file). */
export async function sendBytes<T>(path: string, body: Blob): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    method: "PUT",
    credentials: "include",
    headers: { Accept: "application/json", "Content-Type": "application/octet-stream" },
    body,
  });
  return answer<T>(res, path);
}
