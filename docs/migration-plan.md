# Moving off Supabase

The plan for moving School Wits from Supabase to our own server. Work through it
one phase at a time and tick each box only after its check passes. The site stays
on Supabase, working, until the last phase.

## Where things are now

| Supabase piece | Used by | Becomes |
|---|---|---|
| Postgres: `papers`, `questions`, `paper_images`, `modules`, `module_questions`, `syllabuses` | every page | the same tables in our Postgres |
| `admin_users`, `admin_emails`, `is_admin()` | upload, edit, modules builder | `users`, `user_roles`, `admin_emails` |
| RLS (public read, admin write) | everything | checks in the API (`requireAdmin`) |
| Auth: Google sign-in (`signInWithOAuth`, `getSession`, `onAuthStateChange`) | `hooks/use-auth.ts`, upload, edit | our auth module, modular |
| Storage bucket `question-images` (public, 5 MB, images only) | figures, upload, edit | files on the server's disk, served by nginx |
| Edge Function `parse-paper` | upload | `POST /api/admin/papers/parse` and `/commit` |
| Edge Function `update-question` | edit dialog, module copies | `GET/POST /api/admin/questions/:id/...` |

**Measured size:** 15 papers, 286 questions, 1 syllabus table, a few modules, and
their figures. The data is small. The work is in the code that talks to it:
everything in `lib/supabase/` (12 files) and the 2 Edge Functions.

**Not moved:** Supabase's `auth.users`. There are no real users yet; admins sign in
again once.

## Rules for every phase

- Every phase ends with a check that passes on the server. No phase starts before
  the last one passes.
- **One function signature per piece**: `lib/supabase/*` is replaced by `lib/api/*`
  with the **same exported functions**, so components do not change. One area is
  switched at a time.
- Supabase is not changed or deleted until the final phase, so going back is
  always possible.
- Secrets live only in `api/.env` on the server. Ask before changing nginx, ufw,
  SSH or DNS.
- The parser and the edit logic are reused, not rewritten: `backend/src/extract`
  and `backend/src/edit` are bundled into the API.

## The API's shape

```
api/src/
  app.ts                 helmet, CORS, JSON, routers, errors
  config.ts              settings, checked at start (zod)
  db/                    pool, migrate runner, small query helpers
  http/                  asyncHandler, validate(zod), HttpError, requireUser, requireAdmin
  modules/
    health/              done
    catalogue/           syllabuses, papers, facets         (public read)
    questions/           search, by paper, by topic          (public read)
    modules/             list, one, questions; admin save    (read public, write admin)
    files/               upload to disk, delete              (admin)
    papers-admin/        parse, commit, delete               (admin) uses backend/src/extract
    questions-admin/     leaves, edits, figure, video        (admin) uses backend/src/edit
    auth/                see below
api/migrations/          0001_init.sql, ... run by deploy.sh
api/src/scripts/         import-supabase.ts
```

Each module is `routes.ts` (HTTP only) + `service.ts` (rules) + `repo.ts` (SQL).
Input is validated with zod at the route. SQL is plain parameterised `pg`.

The build bundles with esbuild, so the API can import `backend/src/*` directly;
`tsc` only type-checks.

## Auth, modular

```
auth/
  providers/
    provider.ts          interface AuthProvider { id, start(), callback() -> Identity }
    google.ts            OAuth 2.0 / OpenID Connect, with PKCE and state
    (later) password.ts  email + password, argon2
    (later) github.ts, apple.ts ...
  sessions.ts            create, read, rotate, revoke
  users.ts               find-or-create by identity; roles
  routes.ts              GET /api/auth/:provider/start, GET /api/auth/:provider/callback,
                         GET /api/auth/me, POST /api/auth/logout
```

Tables:

| Table | Holds |
|---|---|
| `users` | id (uuid), email, name, avatar_url, created_at |
| `user_identities` | provider, provider_user_id, user_id, email: one user, many ways to sign in |
| `user_roles` | user_id, role (`admin`, later `teacher`, `student`) |
| `admin_emails` | as now: a verified sign-in with one of these emails gets `admin` |
| `sessions` | sha256(token), user_id, expires_at, last_seen_at, user_agent |

- **A new provider is one file** implementing `AuthProvider`. Nothing else changes.
- **Sessions are opaque tokens stored in Postgres**, sent as an httpOnly, Secure,
  SameSite=Lax cookie. Unlike a JWT, signing out or removing an admin takes
  effect at once. A JWT can be added later for mobile apps, issued from the same
  session.
- **Writes** (POST, PUT, PATCH, DELETE) must come from an allowed Origin: with
  SameSite=Lax, this stops cross-site form posts.

**The domain matters.** A login cookie set by `backend.schoolwits.com` only reaches
the API from a page on `*.schoolwits.com`. From a Netlify or Vercel address, or
from `localhost` calling the live API, the browser treats it as a third-party
cookie and drops it. So:

- **Public pages can move first**, from any address: reading needs no cookie.
- **Login and admin pages switch when the site itself is on `schoolwits.com`**
  (phase 6). In development, run the API on `localhost` too.

## Phases

### Phase 1: the API skeleton ✅
Express + TypeScript, health and database checks, pm2, deploy on push.
- [x] https://backend.schoolwits.com/api/health/db reports `schoolwits`

### Phase 2: the database ✅
- `api/migrations/0001_init.sql`: the final shape of migrations 0001–0021, without
  RLS, `auth`, `storage` and `is_admin()`. Ids kept as they are.
- The new auth tables.
- A migration runner (`npm run migrate`), with a `schema_migrations` table, run by
  `deploy.sh` before the reload.
- [x] On the server, `\dt` lists every table; running migrate twice changes nothing.

### Phase 3: copy the data and files ✅
- `api/src/scripts/import-supabase.ts` (`npm run import:supabase`) reads every public table through Supabase's
  public API (no secret key needed) and downloads every figure.
- Figures go to `/var/lib/schoolwits/files/question-images/…`. **Needs an nginx
  change (ask first):** `location /files/` serves that folder at
  `https://backend.schoolwits.com/files/…`.
- Figure URLs stored inside `questions.content` and `paper_images.public_url` are
  rewritten from the Supabase address to the new one.
- Safe to run again: it replaces what it copied.
- [x] Row counts match Supabase table by table. Every figure URL in the new
  database answers 200. No `supabase.co` left in any stored question.

### Phase 4: read routes, then switch the public pages ✅
- Routes for syllabuses, papers, facets, question search, a paper's questions,
  questions by topic, modules (list, one, its questions).
- `lib/api/*` with the same functions as `lib/supabase/*`, then switch Browse,
  the landing page and the Modules storefront.
- Done in code: the routes are listed in `api/README.md`; `lib/api/` reads them.
  Browse, the landing page and the Modules storefront import `@/lib/api`. Sign-in
  and the admin pages (upload, edit, module builder) still import `@/lib/supabase`.
- **Until phase 7, an admin save goes to Supabase and the public pages do not
  show it** until the copy is run again (`npm run import:supabase` on the server).
- The header's sign-in check still calls Supabase on every page until phase 5.
- [x] Each page shows the same as before, on Supabase and on the API, for the
  same filters. Questions, figures and modules on public pages come from
  `backend.schoolwits.com`; the only `supabase.co` calls left are sign-in (phase 5).

### Phase 5: auth ✅
- Google first (needs: a Google Cloud OAuth client; redirect URI
  `https://backend.schoolwits.com/api/auth/google/callback`; client id and secret
  go into `api/.env` on the server).
- Done in code: `api/src/modules/auth/` (routes in `api/README.md`), 15 tests.
- `useAuth()` switches to `/api/auth/me` **in phase 7, with the admin pages**:
  until then admin saves go to Supabase and need a Supabase sign-in.
- [x] Sign in with Google, `/api/auth/me` shows the user, an `admin_emails` address
  gets `admin`, sign out ends the session in the database.

### Phase 6: the site on our server ✅
- `next build` makes a static site (`out/`). nginx serves it; no Node process
  needed. **The site moves to the main domain, `schoolwits.com` and `www`.** Netlify
  is retired. Needs an nginx site and a certificate for both names (ask first),
  then you point their DNS records at 159.198.77.206.
- Until DNS moves, the nginx site can be tried on the server with a hosts-file
  entry on your PC, so nothing on the old hosting is touched early.
- A second GitHub Actions job builds the site and copies `out/` to the server on push.
- Done in code: `.github/workflows/site.yml` builds on every push to `main` and
  sends `out/` to `api/deploy.sh` (job `site <commit>`), which unpacks it into
  `/var/www/schoolwits/releases/<commit>` and points `current` at it; the last 5
  stay. Going back: `ln -sfn releases/<older> /var/www/schoolwits/current`.
  nginx config: `ops/nginx/`. `www` redirects to `schoolwits.com`.
- Once on the server (needs sudo):
  ```bash
  sudo mkdir -p /var/www/schoolwits/releases
  sudo chown -R mosabbir_dev:mosabbir_dev /var/www/schoolwits
  cd ~/apps/schoolwits
  sudo cp ops/nginx/schoolwits-site-headers.conf /etc/nginx/snippets/
  sudo cp ops/nginx/schoolwits.com.conf /etc/nginx/sites-available/schoolwits.com
  sudo ln -s /etc/nginx/sites-available/schoolwits.com /etc/nginx/sites-enabled/
  sudo nginx -t && sudo systemctl reload nginx
  sudo certbot --nginx -d schoolwits.com -d www.schoolwits.com
  ```
  If certbot cannot reach the server through Cloudflare, set `@` and `www` to
  DNS only (grey) in Cloudflare, run certbot again, then turn the proxy back on.
- [x] The site loads from https://schoolwits.com (www and http redirect there), its
  pages read from the API. Login on the site moves with the admin pages (phase 7).

### Phase 7: admin routes, then switch admin pages ✅
- Upload: figures to disk, parse, commit, using `backend/src/extract`. Delete a paper.
- Edit: leaves, edits, add figure, reset a module copy, video. Using `backend/src/edit`.
- Modules builder: save, add question, delete.
- Done in code: `api/src/modules/admin/` (routes in `api/README.md`), tested on a
  real paper (`api/tests/fixtures/`, 5054 M/J 2016 paper 22). The parser and edit
  rules are `backend/src`, compiled into the API by `npm run vendor`. Every page
  now imports `@/lib/api`; `useAuth()` reads `/api/auth/me`; nothing in `app/`,
  `components/` or `hooks/` mentions Supabase.
- The copy from Supabase (`npm run import:supabase`) now refuses to overwrite a
  database that has papers, unless given `--replace`. It is run once more,
  with `--replace`, right after this phase is deployed and before anything is
  saved on the new site.
- Final copy done 2026-12-07 (11 papers, 187 questions, 6 modules, 85 figures).
  nginx 1.24 had no `.mjs` type, so the PDF reader's worker was refused; fixed in
  `ops/nginx/schoolwits-site-headers.conf`.
- [x] Upload on the new site: 5070 M/J 2016 paper 11 parsed with its PDF and saved
  (40 questions, 19 figures cut and served from `/files`). Edit, video, modules and
  delete clicked through on the live site and working (2026-12-07).

### Phase 8: cut over and clean up
- Copy the data once more (anything saved on Supabase meanwhile), switch the last
  pages, remove `@supabase/supabase-js`, `lib/supabase/`, the Edge Functions and the
  Supabase docs.
- Nightly `pg_dump` and a copy of the files folder, kept for 14 days.
- Supabase is paused, not deleted, for two weeks.
- Done: `lib/supabase/`, `config/supabase.ts`, `@supabase/supabase-js` (site and
  `backend`), the Edge Functions, `backend`'s Supabase client and import script,
  the Supabase migrations and the Netlify config are gone. The docs describe
  the API. The old static site's files moved to `archive/`.
- Kept until Supabase is deleted: `api`'s `npm run import:supabase`, in case it
  must be woken up and copied again. Delete it with the project.
- Backups: `ops/backup.sh`, run by cron at 03:17 UTC as `mosabbir_dev`. Database
  (`pg_dump`) and figure folder (dated copies, unchanged files hard-linked) in
  `~/backups`, newest 14 kept, log in `~/backups/backup.log`. They are on the
  same disk as the data, so they undo mistakes, not a lost server.
- Later: copy each night's backup off the server to Cloudflare R2, keeping the
  newest 5 there (the 14 local copies stay). `rclone` from `ops/backup.sh`, with
  an R2 key limited to that one bucket, stored in `api/.env`.
- Restore:
  ```bash
  pg_restore --clean --if-exists --no-owner -d "$DATABASE_URL" ~/backups/db/schoolwits-<date>.dump
  rsync -a --delete ~/backups/files/<date>/ /var/lib/schoolwits/files/
  ```
- [x] `grep -ri supabase app components hooks lib` finds nothing.
- [x] A backup restored into a scratch database matches the live one (2026-12-07:
  12 papers, 227 questions, 6 modules, 13 links, 104 images; search works).
- [ ] Cron installed and the first night's backup in `~/backups/backup.log`.
- [ ] Supabase paused (dashboard), deleted after two weeks with `import:supabase`.

### After the move: one repo, npm workspaces (2026-12-07)
- `apps/web` (the site), `apps/api`, `packages/parser` (was `backend/`),
  `packages/render` (was `lib/render/`), one lock file. Paths above are as they
  were when each phase was done.
- The deploy key runs `ops/deploy.sh` (the server's `authorized_keys` was
  changed once). The server's secrets are in `apps/api/.env`.

## Decisions

1. **The site lives on the main domain**, `schoolwits.com` and `www`, on our
   server. Netlify is retired. You move the DNS when phase 6 is ready.
2. **Google sign-in only** at the start. Email + password comes later as one more
   provider file.
3. **Figures are served from `https://backend.schoolwits.com/files/…`.**
