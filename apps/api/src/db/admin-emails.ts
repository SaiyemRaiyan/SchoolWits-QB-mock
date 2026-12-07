/**
 * Makes the admin_emails table match ADMIN_EMAILS from .env, at start.
 * The list lives in the server's .env so no address is kept in git.
 */
import type { Db } from "../db.js";

export async function syncAdminEmails(db: Db, emails: string[]): Promise<void> {
  await db.query("delete from admin_emails where not (email = any($1::text[]))", [emails]);
  await db.query(
    "insert into admin_emails (email) select unnest($1::text[]) on conflict (email) do nothing",
    [emails],
  );
}
