/**
 * People and their roles.
 */
import type { Db } from "../../db.js";
import type { Identity } from "./providers/provider.js";

export type User = { id: string; email: string; name: string; avatarUrl: string };

/**
 * The user this identity belongs to, created on first sign-in. A verified
 * email that already has an account links to it, so one person signing in a
 * second way stays one user. An unverified email never links: anyone could
 * claim it.
 *
 * Also sets the admin role: given while the email is in admin_emails (and
 * verified), taken away when it is not.
 */
export async function signInIdentity(db: Db, identity: Identity): Promise<User> {
  const client = await db.connect();
  try {
    await client.query("begin");
    const known = await client.query<{ user_id: string }>(
      "select user_id from user_identities where provider = $1 and provider_user_id = $2 for update",
      [identity.provider, identity.providerUserId],
    );

    let userId = known.rows[0]?.user_id;
    if (!userId && identity.emailVerified) {
      const byEmail = await client.query<{ id: string }>("select id from users where email = $1", [identity.email]);
      userId = byEmail.rows[0]?.id;
    }
    if (!userId) {
      const created = await client.query<{ id: string }>(
        // An unverified email that clashes with an account gets no row of its own.
        `insert into users (email, name, avatar_url) values ($1, $2, $3)
         on conflict (email) do nothing returning id`,
        [identity.email, identity.name, identity.avatarUrl],
      );
      userId = created.rows[0]?.id;
      // Two first sign-ins at once: the other one made the row a moment ago.
      if (!userId && identity.emailVerified) {
        userId = (await client.query<{ id: string }>("select id from users where email = $1", [identity.email]))
          .rows[0]?.id;
      }
      if (!userId) throw new Error("This email belongs to another account; sign in the way you did before.");
    }

    await client.query(
      `insert into user_identities (user_id, provider, provider_user_id, email, email_verified, last_used_at)
       values ($1, $2, $3, $4, $5, now())
       on conflict (provider, provider_user_id)
       do update set email = excluded.email, email_verified = excluded.email_verified, last_used_at = now()`,
      [userId, identity.provider, identity.providerUserId, identity.email, identity.emailVerified],
    );
    // Name and picture follow the provider; the email stays the one the account was made with.
    await client.query(
      `update users set name = coalesce(nullif($2, ''), name), avatar_url = coalesce(nullif($3, ''), avatar_url),
       updated_at = now() where id = $1`,
      [userId, identity.name, identity.avatarUrl],
    );

    const admin =
      identity.emailVerified &&
      (await client.query("select 1 from admin_emails where email = $1", [identity.email])).rowCount === 1;
    if (admin) {
      await client.query(
        "insert into user_roles (user_id, role) values ($1, 'admin') on conflict do nothing",
        [userId],
      );
    } else {
      await client.query("delete from user_roles where user_id = $1 and role = 'admin'", [userId]);
    }

    const user = await client.query<{ id: string; email: string; name: string; avatar_url: string }>(
      "select id, email, name, avatar_url from users where id = $1",
      [userId],
    );
    await client.query("commit");
    const u = user.rows[0]!;
    return { id: u.id, email: u.email, name: u.name, avatarUrl: u.avatar_url };
  } catch (err) {
    await client.query("rollback");
    throw err;
  } finally {
    client.release();
  }
}

/**
 * The user's roles, as they stand now. Admin also needs the email to still be
 * in admin_emails, so removing it from ADMIN_EMAILS (and restarting) takes
 * effect on the next request, not at the next sign-in.
 */
export async function rolesOf(db: Db, userId: string): Promise<string[]> {
  const { rows } = await db.query<{ role: string }>(
    `select r.role from user_roles r join users u on u.id = r.user_id
      where r.user_id = $1
        and (r.role <> 'admin' or exists (select 1 from admin_emails a where a.email = u.email))
      order by r.role`,
    [userId],
  );
  return rows.map((r) => r.role);
}
