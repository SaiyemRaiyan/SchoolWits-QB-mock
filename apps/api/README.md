# School Wits API

Express + TypeScript + PostgreSQL, on our own server. The site reads and writes
only through it (`apps/web/lib/api/` in the site).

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

| `POST /api/admin/figures/paper?paperId=&name=` | admin: upload a paper's figure (body: the image, max 5 MB) → `{ url }` |
| `POST /api/admin/figures/question/:id?name=` | admin: upload a figure while editing a question → `{ url }` |
| `POST /api/admin/papers/parse` | admin: `{ qpTex, qaTex?, images?, subject?, commit? }`; preview, or save with `commit: true` |
| `DELETE /api/admin/papers/:paperKey` | admin: a paper, its questions and module links |
| `POST /api/admin/questions/:id/edit` | admin: leaves, `{ path, value }` edits, add a figure; with `moduleId`, that module's copy |
| `PUT /api/admin/questions/video` | admin: `{ uid, videoId, videoUrl }` |
| `PUT /api/admin/modules` | admin: save a module and its question order → `{ id }` |
| `POST /api/admin/modules/:id/questions` | admin: link one question |
| `DELETE /api/admin/modules/:id` | admin: a module and its links |
| `GET /api/admin/locks/papers` | admin: per paper, how many worked solutions and videos it has and how many are shown |
| `GET /api/admin/locks/questions?paperKey=` | admin: one paper's questions with their solution and video flags |
| `PUT /api/admin/locks` | admin: `{ paperKey, numbers?, solution?, video? }`; show (true) or hide (false); no `numbers` is the whole paper |
| `GET /api/admin/syllabuses` | admin: the subject catalogue with paper counts, and codes papers use that it lacks |
| `POST /api/admin/syllabuses` | admin: add `{ code, title, qualification, board?, sortOrder? }`; 409 if the code exists |
| `PUT /api/admin/syllabuses/:code` | admin: change its title, qualification, board or order |
| `DELETE /api/admin/syllabuses/:code` | admin: remove it; 409 while papers use the code |
| `GET /api/files/<path>` | a file only worked solutions use: 403 unless the solution is shown or the caller is an admin |
| `GET /api/admin/uploads` | admin: the upload queue, newest first |
| `GET /api/admin/uploads/:id` | admin: one upload, with the read paper while it waits for review |
| `POST /api/admin/uploads` | admin: `{ folder, files, mode: auto\|review, replace, subject }` → a job, status `uploading` |
| `PUT /api/admin/uploads/:id/files/:n?offset=` | admin: a piece (under 1 MB) of file n, in order |
| `POST /api/admin/uploads/:id/start` / `commit` / `retry` | admin: queue it / save it from review / queue a failed one again |
| `DELETE /api/admin/uploads/:id` | admin: remove an upload and its files |

The read and auth routes are public; `/api/admin/*` answers 401 without a
session and 403 for anyone not an admin. The JSON shapes are built in `src/modules/mappers.ts`
and read by `apps/web/lib/api/` in the site: change both together.

**Sign-in** lives in `src/modules/auth/`. A provider is one file in `providers/`
implementing `AuthProvider`, plus a line in `providers/index.ts`. The session is
a random token in an httpOnly, SameSite=Lax cookie (`sw_session`); the database
keeps only its sha256. Admin means a verified email listed in `ADMIN_EMAILS`;
removing it takes effect after a restart, without signing anyone out. Writes
(POST, PUT, PATCH, DELETE) are refused unless they come from an address in
`CORS_ORIGINS`. Admin routes use `requireAdmin` from `src/http/auth.ts`.

## On your PC

```bash
npm install                       # at the repo root: every workspace
cp apps/api/.env.example apps/api/.env   # then set DATABASE_URL to a local database
npm run dev:api                   # http://127.0.0.1:3000, restarts on save
npm test -w @schoolwits/api       # the database tests need TEST_DATABASE_URL (a database they may empty)
# The parser and edit rules are @schoolwits/parser (packages/parser), built
# into its dist/ first by build, typecheck, test and dev.
```

The login cookie only reaches the API from a page on the same site, so to try
sign-in or the admin pages on your PC, run the API locally too: give the API another port (`PORT=3001` in
`apps/api/.env`, since the site uses 3000) and put `NEXT_PUBLIC_API_URL=http://localhost:3001`
in the site's `.env.local`.

## Uploads

Papers are read on the server, one at a time, by a worker inside the API
(`src/modules/uploads/`). For each folder it cuts the figures out of the
question paper PDF (poppler: `pdftocairo`, `pdfinfo`) and draws each TikZ
diagram to SVG (Tectonic, then `pdftocairo -svg`), into
`FILES_DIR/question-images/<paper>/`, then parses with those files. A diagram
that fails is a warning and shows as a red box, never a failed upload. The
folder's files wait in `INBOX_DIR` and are deleted once the paper is saved,
skipped or removed.

Requests are rate limited per visitor (`src/http/rate-limit.ts`): 300 a
minute overall, 60 a minute on `/api/questions`, 20 sign-in starts per 15
minutes; the admin upload queue is exempt. A blocked request gets 429 and a
plain `error`. The counts are in memory, which is right for one pm2 process;
several processes would need a shared store (Redis).

Worked solutions are paid, so the diagrams in them are too. On save, a file
only worked solutions use moves from `FILES_DIR` to `PRIVATE_FILES_DIR` and
its address becomes `/api/files/...`, which checks the solution is shown
(`src/modules/files/`). Papers saved before this need one run of
`npm run protect:solution-files` on the server. Edited question text is
cleaned to the parser's own inline tags before it is saved
(`packages/parser/src/edit/clean-html.ts`).

The server needs `poppler-utils` (apt) and Tectonic in `~/.local/bin`
(`TECTONIC_BIN`). Tectonic downloads its LaTeX packages on its first run, a
couple of minutes; later diagrams take about 2 s each.

## Deploying

Push to `main`. GitHub Actions runs the tests, then SSHes to the server, where
`ops/deploy.sh` pulls `main`, installs, builds, reloads pm2 and checks the health
route. A failed check prints the logs and fails the run. By hand on the server:
`~/apps/schoolwits/ops/deploy.sh`.

Secrets live only in `~/apps/schoolwits/apps/api/.env` on the server (see
`.env.example`). Never commit them.
