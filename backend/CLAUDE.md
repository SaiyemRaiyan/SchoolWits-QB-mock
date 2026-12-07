# backend/ — the parser and the edit rules

A standalone npm + TypeScript project, separate from the Next app at the repo
root and from the API in `api/`. Despite the folder name it holds no server
and no database code. It has three things:

- `src/latex/`: the `.tex` -> JSON parser.
- `src/extract/`: the paper reader uploads go through (`docs/paper-extractor.md`).
- `src/edit/`: the rules for editing a stored question (`leaves.ts`).

**The API uses it; the app does not.** `api/` compiles `src/server.ts` into
itself (`npm run vendor` in `api/`, using `tsconfig.server.json` here), so the
code is shared, not copied. Anything exported for the API goes through
`src/server.ts`.

The one link to the app: `tests/render/renderer.test.ts` imports `lib/render/`,
because the parser here and the renderer there are two halves of one pipeline
and only a joint test catches a change on one side breaking the other.
`lib/render/` has no imports of its own, which keeps that cheap.

## How the pieces fit

```
.tex  --[ src/extract + src/latex, inside the API ]-->  JSON  -->  Postgres (questions.content)
JSON  --[ lib/render/, browser only               ]-->  HTML on the page
```

**The parser never runs in a browser and the renderer never runs in Node.**
`src/latex` knows LaTeX and emits only inline formatting tags; `lib/render`
knows CSS classes and emits only structure. They meet at the JSON contract in
`src/latex/types.ts`, mirrored for the renderer in `lib/render/types.ts`, and
nowhere else.

`src/latex/`, `src/extract/` and `src/edit/` have **no dependencies and no
`node:` imports**. `tsconfig.server.json` compiles them with web-standard
types only, so a `node:` import fails the API's build. Only `scripts/` and
`tests/` touch `node:fs`; keep it that way.

Figures are uploaded **before** the final parse, and the resulting
`{ filename: url }` map is an input to it. The parser resolves `\qfig` against
that map and writes the real URL into the figure block, so nothing rewrites
image paths afterwards and no base64 is ever stored. The figure files and the
`paper_images` table belong to the API (`api/src/modules/admin/`).

Committing a paper re-parses the `.tex` on the server rather than saving the
preview, so the database can only ever hold parser output. Editing posts
`{ path, value }` edits that `src/edit/leaves.ts` checks against its own leaf
list; the client never sends a content tree.

Every write of `content` must write `q_text` too (`src/latex/flatten.ts`):
search runs on `q_text`, not on `content`.

## The database

The schema lives in `api/migrations/`, with comments on why each choice was
made. Read those before changing what the parser emits in a way the database
stores. `questions.content` is the whole parsed question as one `jsonb`
column; `module_questions.content_override` is a module's own edited copy.

## Out of scope

- **Purchases / pricing.** No real pricing model yet, so no purchases table,
  no student accounts, no payments.
- **Quick Add** (pasting one question's LaTeX). The parser has no
  single-question entry point; adding one means adding it to `src/latex/`,
  not just a form.

## Layout

```
backend/
  src/
    latex/        the .tex -> JSON parser. types.ts is the JSON contract.
    extract/      the paper reader: one PaperExtractor, thin subject subclasses.
    edit/         what may be edited, and applying edits.
    server.ts     everything the API imports from here.
  scripts/
    parse-paper.ts     npm run parse: report + JSON for one paper, writes nothing
    check-papers.ts    npm run check-papers: every paper in ~/Documents/Question_Papers
  tests/          vitest. latex/, extract/, edit/; render/ drives lib/render/.
                  No question paper is kept in the repo.
  tsconfig.server.json   the API's compile of src/server.ts
```

## Working on this

```bash
cd backend
npm install
npm run typecheck
npm test
npm run check-papers    # after any change to src/extract or src/latex
```

A change here is live once pushed: the API's deploy recompiles it
(`.github/workflows/api.yml` watches `backend/src/**`).
