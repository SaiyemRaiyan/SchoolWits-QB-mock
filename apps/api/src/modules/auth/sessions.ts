/**
 * Being signed in. The browser holds a random token in an httpOnly cookie;
 * the database holds only its sha256, so a copy of the table signs no one in.
 * Signing out deletes the row, which ends the session at once.
 */
import { createHash, randomBytes } from "node:crypto";

import type { Db } from "../../db.js";
import type { User } from "./users.js";

const hash = (token: string) => createHash("sha256").update(token).digest();

export async function createSession(
  db: Db,
  userId: string,
  days: number,
  meta: { userAgent: string; ip: string | undefined },
): Promise<{ token: string; expires: Date }> {
  const token = randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + days * 86_400_000);
  // Expired rows are cleared as new ones are made; there is no cron for it.
  await db.query("delete from sessions where expires_at < now()");
  await db.query(
    "insert into sessions (id, user_id, expires_at, user_agent, ip) values ($1, $2, $3, $4, $5)",
    [hash(token), userId, expires, meta.userAgent.slice(0, 300), meta.ip ?? null],
  );
  return { token, expires };
}

/** The signed-in user for a token, or null when it is unknown or expired. */
export async function readSession(db: Db, token: string): Promise<User | null> {
  if (!token || token.length > 100) return null;
  const id = hash(token);
  const { rows } = await db.query<{
    id: string;
    email: string;
    name: string;
    avatar_url: string;
    stale: boolean;
  }>(
    `select u.id, u.email, u.name, u.avatar_url, s.last_seen_at < now() - interval '10 minutes' as stale
       from sessions s join users u on u.id = s.user_id
      where s.id = $1 and s.expires_at > now()`,
    [id],
  );
  const u = rows[0];
  if (!u) return null;
  // Not a write on every request: last_seen_at moves at most every ten minutes.
  if (u.stale) await db.query("update sessions set last_seen_at = now() where id = $1", [id]);
  return { id: u.id, email: u.email, name: u.name, avatarUrl: u.avatar_url };
}

export async function deleteSession(db: Db, token: string): Promise<void> {
  if (token) await db.query("delete from sessions where id = $1", [hash(token)]);
}
