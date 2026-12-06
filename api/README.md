# School Wits API

Express + TypeScript + PostgreSQL, on our own server. It replaces Supabase step
by step; the site still uses Supabase until each part moves here.

| | |
|---|---|
| Live | https://backend.schoolwits.com |
| Server | `mosabbir_dev@159.198.77.206`, code in `~/apps/schoolwits` |
| Process | pm2 `schoolwits-api` on `127.0.0.1:3000`, behind nginx (HTTPS) |
| Database | PostgreSQL 16 on the server, localhost only |

## Routes

| Route | Answers |
|---|---|
| `GET /api/health` | `{ ok: true }` when the process is up |
| `GET /api/health/db` | `{ ok: true, database, version, ms }`, or 503 when the database does not answer |
| `GET /api/papers` | every paper |
| `GET /api/syllabuses` | the subject catalogue, in its own order |
| `GET /api/facets` | the values each filter offers, and the paper and question counts |
| `GET /api/topics?subject=` | one subject's topics |
| `GET /api/questions?subject=&paper=&variant=&session=&year=&topic=&text=&paperKey=` | questions with their paper; every filter optional, all must match |
| `GET /api/questions/paper-keys?subject=&topic=` | the papers of a subject with a question on the topic |
| `GET /api/modules` | every module, with its question uids |
| `GET /api/modules/:id` | one module, or 404 |
| `GET /api/modules/:id/questions` | its questions, with the module's edited copies applied |

| `GET /api/auth/providers` | the sign-in ways offered, e.g. `{ providers: ["google"] }` |
| `GET /api/auth/me` | `{ user, roles, admin }`; `user` is null when signed out |
| `GET /api/auth/google/start?returnTo=` | sends the browser to Google; comes back to `returnTo` (one of our own addresses) |
| `GET /api/auth/google/callback` | Google sends the browser back here |
| `POST /api/auth/logout` | ends the session (deletes its row) |

All of these are public. The JSON shapes are built in `src/modules/mappers.ts`
and read by `lib/api/` in the site: change both together.

**Sign-in** lives in `src/modules/auth/`. A provider is one file in `providers/`
implementing `AuthProvider`, plus a line in `providers/index.ts`. The session is
a random token in an httpOnly, SameSite=Lax cookie (`sw_session`); the database
keeps only its sha256. Admin means a verified email listed in `ADMIN_EMAILS`;
removing it takes effect after a restart, without signing anyone out. Writes
(POST, PUT, PATCH, DELETE) are refused unless they come from an address in
`CORS_ORIGINS`. Admin routes use `requireAdmin` from `src/http/auth.ts`.

## On your PC

```bash
cd api
npm install
cp .env.example .env      # then set DATABASE_URL to a local database
npm run dev               # http://127.0.0.1:3000, restarts on save
npm test                  # the database tests need TEST_DATABASE_URL (a database they may empty)
```

To run the site against this API, give the API another port (`PORT=3001` in
`api/.env`, since the site uses 3000) and put `NEXT_PUBLIC_API_URL=http://localhost:3001`
in the site's `.env.local`.

## Deploying

Push to `main`. GitHub Actions runs the tests, then SSHes to the server, where
`deploy.sh` pulls `main`, installs, builds, reloads pm2 and checks the health
route. A failed check prints the logs and fails the run. By hand on the server:
`~/apps/schoolwits/api/deploy.sh`.

Secrets live only in `~/apps/schoolwits/api/.env` on the server (see
`.env.example`). Never commit them.
