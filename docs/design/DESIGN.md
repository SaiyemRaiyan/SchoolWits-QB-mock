# School Wits: design handoff

A Cambridge O Level / IGCSE / A Level past-paper question bank. Content is LaTeX parsed to JSON, so questions are text, not PDF. That is the product's leverage.

Each paper has three views per question: **Question**, **Mark scheme**, **Worked solution**.

Mobile first, then desktop. Edexcel is out of scope for now.

## How to use the files in `boards/`

- Each `*.dc.html` is a design mockup of one screen. Treat them as a **visual and behaviour reference**, not production code.
- Rebuild them as Next.js components. Do not copy the markup, the `{{holes}}` or the `DCLogic` classes.
- `canvas.json` shows where each board sits on the design canvas and its size. Ignore it for the build.
- **All content in the boards is sample data.** Questions, mark schemes, worked solutions, paper structures, session availability per qualification, module names, question counts and prices were invented for the mock. Replace with real data from the JSON.

## Decisions log

Newest first. Add a line whenever a choice changes what is built.

- **2026-12-11.** Admin has a Subjects section: the syllabus catalogue (code, name, qualification, board, order) that Browse lists, with the codes the bank uses but the catalogue lacks offered as one-click adds. A code with papers cannot be deleted.

- **2026-12-11.** Switch paper (the Switch board) on every screen: tap the viewer title to pick Year / Session / Paper / Variant of the same subject. A bottom sheet on a phone, a popover under the title on desktop (it replaces the native paper select). A choice that would leave no paper moves the others to one that exists and says so; values not in the chosen year or session are dimmed. The header shows the code as printed ("4037/22/M/J/25"), not the internal key. On a phone the module row on the landing page only swipes; the scroll drift is desktop-only. Whole paper on a phone has its own bar: "All N questions" (the grid) and "One at a time" to go back.

- **2026-12-10.** Polish pass: weights capped at 600 (Fraunces reads best there), no uppercase tracked labels, no trailing periods on section headings (the hero keeps its three beats). Module covers are answer booklets (ruled paper, marker margin, the title underlined in marker), replacing the random hue gradients. The drifting codes behind "Every subject, by its code" are gone; the pinned statement is shorter.
- **2026-12-10.** Fonts: headings and the wordmark in Fraunces at Softness 100 (closest free match to Recoleta), body in IBM Plex Sans, codes still JetBrains Mono. All SIL Open Font Licence. Question content keeps the body font.
- **2026-12-10.** Uploads are read on the server: Single paper (waits for review) or Bulk folders (saved on their own unless a check needs a look; papers already in the bank skipped unless Replace is ticked), with a queue table. Figures come only from the PDF; the figure-image drop zone is gone. TikZ diagrams are drawn as SVG; one that fails keeps the red box.
- **2026-12-10.** Admin lives at `/admin`: a side nav (Overview, Uploads, Modules, Locked content) with cards and shadcn tables. Upload moved from `/upload`, the builder from `/modules/builder`. Worked solutions and videos are paid and start hidden: the API leaves a hidden one out for everyone but admins, who see it marked "Hidden from students". Show or hide per paper or per question. The landing page keeps the solution claims, marked "coming soon".
- **2026-12-10.** Every page is on the design system; the old dark theme (`--sw-*`, Fraunces, IBM Plex Mono) is deleted. shadcn's semantic colours are mapped onto the tokens, so Upload, the module builder and the edit dialog follow without per-page restyling. Upload shows Upload for admins in the app bar; Sign in is a quiet text button (students never need an account).
- **2026-12-10.** Browse follows the DesktopBrowse board: search in the top bar, a fixed left column (qualification switch, subject list with pins, then filters), Continue card above the subject. Multiple-choice options are always clickable; without a stored answer the pick is shown and the hint points to the mark scheme.
- **2026-12-10.** Modules: the storefront is `/modules` (search, All / Free / Owned and subject chips, generated covers); one module is `/modules?module=ID`, a link you can share, with each question on its own Question / Mark scheme / Solution tabs. A module not owned shows question 1 as a free preview and lists the rest. The builder moved to `/modules/builder` (admin) and keeps the old look until the admin pages are restyled.
- **2026-12-10.** Browse and the viewer are separate pages: Browse lists papers, the viewer (`/browse/paper`) steps through one paper. Full-text question search and the topic filter are kept from the old site (the boards have neither): the search box offers "Search questions for …", and a subject page has a Topic select that lists that topic's questions. "Whole paper" (every question in one scroll) is kept too. Moving to the next question goes back to the Question tab.
- **2026-12-10.** Pinned subjects and Recent live in the browser (localStorage), no account. Question content uses one look everywhere: part labels in the margin, mono [marks], no boxes or shadows.
- **2026-12-10.** Build with the tokens below (Inter, purple, yellow); the client spec stays a later swap.
- **2026-12-10.** The landing page may use motion, depth and parallax; the app pages follow the design rules strictly. Same tokens and buttons everywhere.
- **2026-12-10.** In this redesign: Continue / Recent / pinned subjects (stored in the browser) and the desktop Split view. Self-marking and the copyright safeguards come later; leave room for them.
- **2026-12-10.** Order: foundation and landing page, then Browse + viewer, then Modules, then the admin pages (Upload, builder, edit) restyled to match.

## In the code

| What | Where |
|---|---|
| Tokens (colours, fonts) | `apps/web/styles/tokens.css`: the one file to change. Tailwind names: `bg-brand`, `text-ink`, `text-ink-muted`, `border-line`, `border-edge`, `bg-chip`, `bg-marker`, `font-ui`, `font-code` |
| Buttons | `apps/web/components/ds/press-button.tsx`: `PressButton`, `PressLink` (primary / secondary / quiet) |
| Chips, codes | `apps/web/components/ds/chip.tsx` |
| Top bar | `apps/web/components/ds/site-nav.tsx` (landing, with the call to action); `apps/web/components/ds/app-bar.tsx` (app pages: search in the bar, Papers / Modules) |
| Footer | `apps/web/components/ds/site-footer.tsx` |
| Everything on one page | `/design-system` on the site (not linked, not indexed) |
| Landing page | `apps/web/app/page.tsx`, sections in `apps/web/components/landing/` |
| Admin | `apps/web/app/admin/`; shell and section nav in `apps/web/components/admin/admin-shell.tsx`, Hidden / Shown pill in `lock-status.tsx`, tables from `components/ui/table.tsx` |
| Bottom sheet | `apps/web/components/ds/bottom-sheet.tsx`: shadcn `Sheet` in our tokens |
| Browse | `apps/web/app/browse/browse-client.tsx`, pieces in `apps/web/components/browse/` |
| Viewer | `apps/web/app/browse/paper/paper-client.tsx`, pieces in `apps/web/components/viewer/` |
| Question content styles | `apps/web/styles/question-content.css` (the renderer's HTML; tokens only) |
| shadcn primitives | `apps/web/components/ui/`, coloured by `apps/web/app/globals.css`, which maps `--primary`, `--border`... onto the tokens |
| Account menu, app bar | `apps/web/components/ds/account-menu.tsx`, `apps/web/components/ds/app-bar.tsx` |
| Modules | `apps/web/app/modules/modules-client.tsx`, `apps/web/components/modules/` (`module-cover.tsx`, `module-detail.tsx`, `checkout-dialog.tsx`) |
| Pinned / Recent / Continue | `apps/web/lib/reading-history.ts` |

Overlays and form primitives (sheet, dialog, menu, select) come from shadcn in `apps/web/components/ui/`; a `components/ds/` wrapper gives them the tokens, so pages never restyle a primitive inline. Never write a hex value in a component: add a token.

## Tokens

| Token | Value |
|---|---|
| Primary (purple) | #5B34D6 |
| Primary dark edge (pressed buttons) | #3A1C9E |
| Secondary (yellow) | #FFC933 |
| Text | #1B1530 |
| Muted text | #5F5878 |
| Lines | #E3DEF2 |
| Chip background | #F3F0FC |
| Border | #CFC8E8 |
| Headings, wordmark | Fraunces, Softness 100 |
| UI font | IBM Plex Sans |
| Mono (codes, marks) | JetBrains Mono |
| Spacing | 8px grid |
| Tap targets | 48px minimum |

### Known open item: client spec differs

The client supplied a separate fonts and colours spec: Recoleta (headings, 600) plus IBM Plex Sans (the fonts now follow it, with Fraunces as the free stand-in for Recoleta), primary #6648FF, secondary #C5E57E (lime), dark text #16161D. It also has good question-text rules (see below).

**Decision for now: keep the tokens above.** The client spec is a later swap. Keep all colours and fonts behind tokens or CSS variables so the swap is one file. Do not "fix" the mismatch on your own.

The mono font breaks the one-font rule. This has not been confirmed. If kept, IBM Plex Mono fits the client's font family.

### Question text rules (from the client spec, worth adopting now)

- Size 16 to 17px, line height about 1.55.
- Narrow no-break space (`&#8239;`) between a number and its unit: 1.5 N.
- Powers with `<sup>`, never Unicode superscripts.
- Variables in italic (x, y, n); numbers and units upright.
- Greek and symbols as Unicode: α β Ω × °. Use × for multiplication, not x.
- Simple fractions as CSS stacked fractions. KaTeX only for complex expressions.
- Never set question content in a display serif: it may lack Greek letters and arrows.

## Design rules

1. Every element must serve a task. If it doesn't, remove it.
2. No drop shadows by default. (The current live site is full of them, and the owner dislikes it.)
3. Colour is for meaning only: primary for actions and active state, yellow for filter and active markers.
4. Content gets most of the screen.
5. Reading text is large with a comfortable line length (desktop reading column max 720px).
6. **No highlighting of command words or question text.** It was tried and rejected as distracting.
7. No gamification: no streaks, badges or timers.
8. Buttons are the "chunky pressable" style: filled, with a darker bottom edge that compresses on press. The owner likes this.
9. Direction A "exam paper" character: ink-style self-marking ticks, margin question numbers, monospace [marks] and paper codes.

## Information architecture

Hierarchy: **Qualification** (O Level / IGCSE / A Level) → **Subject plus code** (e.g. Physics 5054 / 0625 / 9702, because "Physics" alone is ambiguous) → **Year / Session / Paper / Variant**.

- Search is a shortcut that sets the subject and clears itself. It is never a second filter.
- Paper-code jump is supported ("5054/42").
- Pinned subjects, Recent and a Continue card sit on the home state.
- Desktop filters are live with counts per option. Zero-count options are disabled. Mobile uses a bottom sheet with an Apply button.

## Screen map (`boards/`)

| File | Platform | What it shows |
|---|---|---|
| `Main.dc.html` | Mobile | Viewer. Top bar, "Question N of 23" button opening a question-grid sheet, prev/next, bottom tabs Question / Mark scheme / Solution |
| `Browse.dc.html` | Mobile | Home (Continue, pinned subjects, Recent), qualification then subject picker, subject page with year and session chips, search |
| `Switch.dc.html` | Mobile | Viewer variation: tap the title to open a "Switch paper" sheet (subject locked, Year / Session / Paper / Variant chips) |
| `LongQuestion.dc.html` | Mobile | Long structured question (Biology 5090 Q1, 24 marks): part chips with marks, collapsible context stem, answer space sized by marks, inline figure |
| `Modules.dc.html` | Mobile | Modules storefront: search, filter chips, list rows with price pill, detail sheet |
| `Desktop.dc.html` | Desktop | Viewer. Paper dropdowns, left question rail, tabs by default plus a Split view toggle, MCQ checking, 720px reading column |
| `DesktopBrowse.dc.html` | Desktop | Left filters (qualification, subject, multi-select Year / Session / Paper), live results grouped by session and year, variant buttons |
| `DesktopModules.dc.html` | Desktop | Modules storefront: unboxed YouTube-style card grid with generated covers |
| `CharacterSheet.dc.html` | Reference | Character A1 Clean ink (default). A2 and A3 are variations. Still contain the rejected highlighter demo, ignore that part |

## Behaviour notes

- Viewer tabs: Question / Mark scheme / Solution. Tabs are the desktop default. Split view shows two at once.
- Self-marking: ticks against mark scheme points, with a score.
- Mark schemes use Cambridge semicolon style.
- Modules: Cambridge content is always free. Paid modules sell only original material (solutions, explanations, videos, tags). Covers are generated from data (code, title, tint), not images. Prices in BDT only.
- Variant: picking F/M auto-switches the variant to 2 with a note.

## Copyright policy (affects the data model)

The Cambridge risk is accepted with safeguards:
- A source flag on every item.
- Instant unpublish.
- A takedown page and attribution.
- Never paywall Cambridge content and never sell bundles of it.

## Built without a board

- **Top bar** (`SiteNav`): logo, Browse, Modules, one primary action. Hairline rule when scrolled, no shadow. Mobile: menu button opening a list.
- **Footer** (`SiteFooter`): dark ink band closing every page: logo and one line, link columns, the wordmark set large, a bottom bar with the trademark note and Back to top.
- **Landing page**: no small eyebrow labels above headings (removed at the owner's request). (1) hero with kinetic headline, two-tap subject picker (qualification chip, then subject by code), live counts, and a CSS-3D stack of three exam sheets that fans out on scroll; (2) one statement pinned while its words fill in; (3) Question / Mark scheme / Worked solution cards stacking as you scroll; (4) subjects from the bank by code, with codes drifting behind; (5) modules with generated covers; (6) final call to action. Smooth scrolling (Lenis) and motion are off for anyone with reduced motion set.

- **Browse search** suggests, in order: a paper-code jump, matching subjects, then "Search questions for …" (in this subject, and in every subject). Picking one clears the box.
- **Question results** (text or topic search): one row per question with paper, [marks], the first lines of text and the topic; 40 at a time.
- **Whole paper** in the viewer: every question in one scroll with sticky document tabs; the rail and question grid jump within it.

## Not designed yet

- Full page / focus mode (mobile and desktop)
- Aa sheet (text size, dark mode, figure handling) and figure tap-to-zoom
- The By topic / By subject toggle (a Topic select on the subject page stands in for now)
- Creator panel. The admin pages (Overview, Uploads, Modules, Locked content) and the edit dialog were built without a board, on the shadcn primitives in the tokens.
- Progress tracking (plain CRUD, later), annotation and markup (later)
- Empty states, Teach mode

## Known gaps in the boards

- LongQuestion: part chips don't follow scroll. Parts (a)(ii) to (d) are placeholders.
- Desktop paper, year, session and variant dropdowns are cosmetic only.
- Only Q1 of Maths D 4024 M/J 2025 has real-shaped content on mobile.
