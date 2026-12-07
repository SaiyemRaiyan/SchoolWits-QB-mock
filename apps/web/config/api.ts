/* =====================================================================
   Where the School Wits API lives. Not a secret.

   The env var is an override: set NEXT_PUBLIC_API_URL=http://localhost:3001
   in .env.local to run the site against an API on this machine.
   ===================================================================== */
export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? "https://backend.schoolwits.com").replace(
  /\/+$/,
  "",
);
