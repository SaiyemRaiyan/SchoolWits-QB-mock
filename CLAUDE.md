# CLAUDE.md

Guidance for working in this repo. See `README.md` first for the product
description (routes, the `.tex` format, how to run it).

## One repo, npm workspaces

```
apps/web/          the site
apps/api/          the API
packages/parser/   the .tex parser, paper reader, edit rules
packages/render/   questions.content (JSON) -> HTML
ops/               deploy.sh, backup.sh, nginx
```

One `npm install` at the root installs all four (one `package-lock.json`).
Run a script in one of them with `-w`, e.g. `npm test -w @schoolwits/parser`.

- **`apps/web`** (`@schoolwits/web`): Next.js App Router, TypeScript,
  Tailwind v4, shadcn (base-nova preset, so the primitives are **Base UI**,
  not Radix — `render` props rather than `asChild`, and `Menu.GroupLabel` must
  sit inside a `Menu.Group`). Builds as `output: "export"`, so **no route may
  depend on a server at request time**. Data loads client-side, through
  `apps/web/lib/api/` only. Read `apps/web/AGENTS.md`: this Next version
  differs from what you may know.
- **`apps/api`** (`@schoolwits/api`): Express + Postgres on our own server,
  `https://backend.schoolwits.com`. See `apps/api/README.md`.
- **`packages/parser`** (`@schoolwits/parser`): the `.tex` parser
  (`src/latex`), the paper reader (`src/extract`) and the edit rules
  (`src/edit`). The API imports it; `npm run build` there compiles
  `src/server.ts` into `dist/`, and the API's build runs that first. Read
  `packages/parser/CLAUDE.md` before touching anything in it.
- **`packages/render`** (`@schoolwits/render`): shipped as TypeScript
  source; the site compiles it (`transpilePackages`). The parser's tests
  import it too, so the two halves are tested against each other.

The site never imports the parser, and the API never imports the site.

## Working conventions

- **Parser and renderer are one pipeline cut in half, not two copies.**
  `packages/parser/src/latex/` knows LaTeX and emits only inline formatting tags;
  `packages/render/` knows CSS classes and emits only structure. They share no
  code and meet at the JSON contract in `packages/render/src/types.ts`. Parsing LaTeX
  in `packages/render/`, or hardcoding a CSS class in `packages/parser/src/latex/`, is the
  mistake.
- **`packages/render/` has no imports outside itself.** That is what lets the
  parser's test suite pull it in without dragging the site along. Keep it
  that way.
- **The parser never runs in the browser.** Uploads go to a queue on the
  server (`apps/api/src/modules/uploads/`): it cuts figures from the PDF,
  draws TikZ diagrams to SVG, parses, and saves or waits for review. Saving
  from review re-parses the files rather than taking the preview JSON, so the
  database can only ever hold parser output.
- **Question editing posts `{path, value}` edits, never a content tree.** The
  API (`POST /api/admin/questions/:id/edit`) returns the leaf list and validates against it,
  so the client never decides what is editable. See `packages/parser/src/edit/leaves.ts`.
- **Worked solutions and videos are paid and start hidden.** `toQuestion` in
  `apps/api/src/modules/mappers.ts` removes a hidden one unless the caller is an
  admin, so every route that sends a question must go through it. Flags are
  per question (`solution_visible`, `video_visible`); `/api/admin/locks` sets them.
  Files only worked solutions use live in `PRIVATE_FILES_DIR` and are served by
  `/api/files`, which checks the same flag (`apps/api/src/modules/files/`).
- **Edited text is cleaned on the server.** `applyEdits` keeps only the parser's
  own inline tags (`packages/parser/src/edit/clean-html.ts`), because the site
  shows content with innerHTML.
- **The API is the security boundary.** Every UI gate (`useAuth().admin`,
  `AdminGate`) is presentation; every `/api/admin` route runs `requireAdmin`.
  The login is an httpOnly session cookie the page never sees.
- `packages/parser/src/latex/` and `packages/parser/src/extract/` must stay **dependency-free
  with no `node:` imports**, so they compile for the API with web-standard
  types only (`packages/parser/tsconfig.server.json`).
- **Uploads are read by `packages/parser/src/extract/`** (`docs/paper-extractor.md`): one
  base class for every subject. Fix a misread with a rule that is true of any
  paper, never a special case, and check all subjects with `npm run check-papers -w @schoolwits/parser`.
  An equation that is not certain is passed and flagged, never guessed.

## Styling

- **The design system is `docs/design/DESIGN.md`.** Read it before any UI
  work, and update its decisions log when a choice changes. Tokens live in
  `apps/web/styles/tokens.css` (`bg-brand`, `text-ink`, `border-line`...);
  never put a hex value in a component. Shared pieces are in
  `apps/web/components/ds/`; `/design-system` shows them all.
- shadcn's semantic colours (`--primary`, `--border`...) are defined in
  `apps/web/app/globals.css` in terms of those tokens, so every
  `components/ui` primitive is on the design system too. Use the primitives
  for overlays and form controls; give them a `components/ds/` wrapper rather
  than restyling one inline.
- `apps/web/styles/question-content.css` styles the HTML `packages/render/` emits. Tailwind
  cannot reach inside `dangerouslySetInnerHTML`, so that file is the only way
  to style a question body.

## Checks

```bash
npm run lint -w @schoolwits/web && npm run typecheck -w @schoolwits/web   # the site
npm run typecheck -w @schoolwits/parser && npm test -w @schoolwits/parser # the parser, 545 tests
npm run typecheck -w @schoolwits/api && npm test -w @schoolwits/api       # the API; tests need TEST_DATABASE_URL
```

`npm run build -w @schoolwits/web` is the production build; CI runs it on every
push, so it need not be run locally.

```bash
npm run check-papers -w @schoolwits/parser   # after any change to src/extract or src/latex
```
