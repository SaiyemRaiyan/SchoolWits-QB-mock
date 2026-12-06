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

## On your PC

```bash
cd api
npm install
cp .env.example .env      # then set DATABASE_URL to a local database
npm run dev               # http://127.0.0.1:3000, restarts on save
npm test
```

## Deploying

Push to `main`. GitHub Actions runs the tests, then SSHes to the server, where
`deploy.sh` pulls `main`, installs, builds, reloads pm2 and checks the health
route. A failed check prints the logs and fails the run. By hand on the server:
`~/apps/schoolwits/api/deploy.sh`.

Secrets live only in `~/apps/schoolwits/api/.env` on the server (see
`.env.example`). Never commit them.
