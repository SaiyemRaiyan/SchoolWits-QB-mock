/**
 * The one connection pool. Postgres listens on localhost only, so no TLS.
 */
import pg from "pg";

export type Db = Pick<pg.Pool, "query" | "end">;

export function createPool(connectionString: string): pg.Pool {
  return new pg.Pool({
    connectionString,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
  });
}
