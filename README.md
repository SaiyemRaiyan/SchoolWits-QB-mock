# School Wits — Cambridge Question Bank

A searchable bank of Cambridge O Level and IGCSE past-paper questions, with
mark schemes and worked solutions. Papers are uploaded as LaTeX and parsed
into structured JSON; nothing on screen is hand-written content.

## Running it

```bash
npm install
npm run dev          # http://localhost:3000
```

The site talks to the School Wits API (`api/`, live at
`https://backend.schoolwits.com`). Set `NEXT_PUBLIC_API_URL` to point a local
build at another copy of the API, such as one running on your PC (see
`api/README.md`); otherwise no environment variables are needed.

## Pages

| Route | What it does |
| --- | --- |
| `/` | Gateway. Pick subject, curriculum and optionally a topic, then jump into the bank. |
| `/browse` | The bank. Filter by qualification, subject, paper, variant, session, year and topic, or search full text. Shows a question with its mark scheme, worked solution and video, or the whole paper end to end. |
| `/modules` | Topic packs. The storefront is public; the builder is admin-only, and can edit a question's values for one module without touching the paper. |
| `/upload` | Admin-only. Upload a Questions `.tex` and an Answers `.tex` plus figures, preview what the parser produced, then commit. |

Signing in is Google, through the API. An admin is a verified email listed in
the `admin_emails` table. Every UI gate is presentation only: each `/api/admin`
route checks the session again and refuses everyone else.

## The `.tex` format

Papers are written against the templates in `templates/`, which are served
from the Upload page too. The parser accepts that documented format, not
arbitrary LaTeX; `templates/README.md` is the spec, including the conventions
that are easy to get wrong (how mark-scheme labels carry across rows, and the
two different `mstab` column counts).

`archive/` keeps leftovers from the old static site (its pages, old-dialect
`.tex` samples, screenshots). Nothing uses them.

## Layout

```
app/           Next.js routes. (app)/ is the signed-in shell: one nav, one search.
components/    Feature folders (browse/, modules/, upload/, edit/) + ui/ from shadcn.
lib/render/    questions.content (JSON) -> HTML. types.ts is the parser contract.
lib/api/       The data layer, split by domain. Components import from "@/lib/api".
config/        The API address and the nav, as data.
api/           The API: Express + Postgres, schema in api/migrations/. See api/README.md.
backend/       The .tex parser, the edit rules, paper checks. Compiled into the API.
ops/           nginx config for the site.
templates/     The canonical .tex templates and the format spec.
```

## Deploying

Push to `main`. GitHub Actions does the rest:

- `site.yml` builds the static export (`out/`) and sends it to the server,
  where `api/deploy.sh` unpacks it under `/var/www/schoolwits/releases/` and
  switches `current` to it. nginx serves it (`ops/nginx/`).
- `api.yml` tests the API and, when `api/` or the parser changed, pulls and
  restarts it on the server.

Secrets live only in `api/.env` on the server.
