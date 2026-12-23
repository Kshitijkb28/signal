# Signal — Kshitij Bhardwaj, portfolio v2

A one-page portfolio that lives on a flip-dot display. An ivory, typographic page of ruled "sheets" sits over one
electromechanical board (9,000–75,000 discs depending on the screen). The machine captures the typeset name disc by
disc, dissolves it as you scroll, spells the résumé's own numbers between the sheets, prints cellular-automaton artwork
seeded by each project's name inside the project windows, and physically flips every disc when the theme changes.
Nothing is imported for the effects: discs are analytic SDFs in one fragment shader, their motion is a damped-spring
simulation on the CPU, titles are split-flap cells, the favicon is the machine's own 5×7 alphabet.

Every fact on the page comes from `src/data/content.json`, which mirrors `public/Kshitij-Bhardwaj-Resume.pdf` and can
be edited on the live site (see [Editing the site](#editing-the-site)).

## Run

```bash
npm install
npm run dev          # http://localhost:3100
npm run build        # production build (Vercel / next start)
npm start            # serves the production build on :3100
npm run build:static # static export to out/ (GitHub Pages); honours NEXT_PUBLIC_BASE_PATH and NEXT_PUBLIC_SITE_URL
```

Quality gate: `npx tsc --noEmit && npm run lint && npm test && npm run build`.

## How it is built

| Layer | Where | Notes |
| --- | --- | --- |
| Page, sections, navigation | `src/app`, `src/components/{hero,sections,nav,ui}` | Next.js 16 App Router, React 19, server-rendered; readable at 0 ms without JavaScript |
| Board core | `src/lib/board/{sim,compositor,bitmap-font,raster,visible-rects,ca}.ts` | Pure TypeScript, unit-tested (`vitest`) |
| Renderers | `src/lib/board/{gl,shaders,canvas2d}.ts` | WebGL2 full-screen-triangle SDF discs, scissored to the visible rects between sheets; Canvas 2D fallback |
| The programme | `src/lib/board/programme.ts` + `programme/*` | Entrance (self-test sweep, capture/echo), dissolve, interludes, prints, tape, menu narration, theme wave, wipe, brush, frame guard, calm |
| Split-flap text | `src/components/flap` | One scheduler with a global flip budget; `aria-hidden` cells plus visually hidden text |
| Tokens and primitives | `src/app/globals.css` | Tailwind v4 CSS-first tokens, day/night themes, reduced-motion rules |

Design spec and decisions: `docs/DESIGN.md`. Build plan and contracts: `docs/PLAN.md`, `docs/PHASE2.md`, `docs/PHASE3.md`.

### Tiers and switches

The board picks a tier from the device (`high`, `mid`, `low`, `2d`) and demotes itself if frames run long. Calm mode
(`prefers-reduced-motion`, the calm toggle, Data Saver) shows a still frame instead of motion. URL switches for testing:
`?tier=high|mid|low|2d|static`, `?debug=bands` (overlay of the rects the board draws into), any `?debug` exposes
`window.__board.stats()`.

## Editing the site

Open the live site with `?edit` (https://kshitijkb28.github.io/signal/?edit). Nothing on the page links to it: visitors never see any of
this, and none of the editor's code loads for them.

1. **Sign in** with a GitHub token. The dialog links to GitHub's "new fine-grained token" page with the name, a 90-day
   expiry and the permissions filled in (**Contents: Read and write**, **Actions: Read-only** to see when a publish is
   live). Choose **Only select repositories** there and pick all three: `kshitijkb28.github.io`, `heavy` and
   `signal`. One token then edits the three sites, and signing in on one signs in on the others. The token is only
   ever sent to api.github.com and kept for that tab until you close it or sign out; the page then shows an **Edit**
   button. Tick **Remember on this device** to keep it in the browser. Every page on the github.io address shares that
   storage, so your other Pages sites could read a remembered token: leave it off on shared computers. **Sign out**,
   beside Publish, removes it.
2. **Edit.** Every section gets an Edit button. Its panel (beside the page on wide screens, a bottom sheet below) has the
   fields, and add / remove / reorder for every list. The page updates as you type: numbering, dates, the section
   counts, the stats and the line about your current role follow by themselves (with no current role it reads
   "Latest"). A field with a problem is marked where it is, and Publish waits until it is fixed. Websites (of a role or
   a project), the phone number and an education score are optional: without them the name shows as text and the button,
   the row or the score is left out. The draft is kept in the browser until you publish or discard it; the next time you
   open the editor it offers to restore it.
3. **Publish.** One commit to `main` (`content: …`, the draft as `src/data/content.json` plus a replacement résumé PDF
   if you picked one under Contact); the Pages workflow rebuilds and the edit bar says when the site is live (about two
   minutes). Every publish is a commit, so history and rollbacks are plain git. If `content.json` changed somewhere else
   in between, the editor stops before writing anything.

Each site keeps its own `content.json`: publish on each one you want to change.

What follows the content on its own: the words the machine spells between the sheets, the automaton each project prints (its
rule and seed come from its name and tools, never two alike), the departure board and its SEEN IN links, the share image
(redrawn by the workflow) and the sitemap date.
What stays fixed: the name (the machine captures it disc by disc) and the order and labels of the sections. The site
edits in calm mode: the board rests and every section shows its final state.
Counts and lengths are capped by `LIMITS` in `src/data/contract.ts`, the sizes the layout is proven against from 320 px
up; the build checks the file with the same rules (`src/data/schema.ts`), so an invalid commit never deploys and the live
site keeps its last good version.

Without GitHub: `npm run dev`, then http://localhost:3100/?edit=demo edits a draft that cannot publish (demo mode also
works in a build made with `NEXT_PUBLIC_EDITOR_DEMO=1`, never on the deployed site).

## Verification

```bash
npm run verify:overflow    # 11 viewports × 2 themes: no overflow, no cut-off or hidden text, hero fit, 44 px tap targets, clean console
npm run verify:bands       # the board draws only between the sheets (uses ?debug=bands)
npm run verify:contrast    # every text/background pair in both themes ≥ 4.5:1
npm run verify:lighthouse  # mobile (devtools throttling) + desktop per tier; run against a production server
npm run verify:editor      # the editor in demo mode (a NEXT_PUBLIC_EDITOR_DEMO=1 build): every panel, live edits, restore, the longest content
npm run verify:publish     # the editor's GitHub flow against a scripted api.github.com (nothing reaches GitHub)
npm run icons              # redraws the favicons and the share card (-- --only=og: the share card alone)
```

The scripts drive the installed Chrome (macOS, Windows or Linux; `CHROME_PATH` overrides where it is) through
`playwright-core` because headless Chromium's software GPU starves `requestAnimationFrame`. Pass a URL to target another
server, e.g. `node scripts/verify/overflow.mjs http://localhost:3101`; `node tools/static-serve.mjs out 3100` serves a
static export.

Content stress tests: `src/data/fixtures/content.max.json` fills every limit and `content.min.json` keeps one of
everything. `CONTENT_FIXTURE=src/data/fixtures/content.max.json npm run build:static` builds the site from one (the
`@content` alias in `next.config.ts`); run the checks above on it.

## Deploy

- **Vercel:** import the folder as a project; defaults work (`npm run build`).
- **GitHub Pages:** push to a repository and enable Pages → "GitHub Actions". `.github/workflows/deploy.yml` builds the
  static export with the base path reported by `actions/configure-pages`, so the same workflow serves a user site
  (`<owner>.github.io`) or a project site (`<owner>.github.io/<repo>`).

## Browser support

Evergreen Chrome, Edge, Firefox and Safari 16.4+ (needs `<dialog>`, `100svh`, variable fonts, WebGL2 for the full
board; everything degrades to Canvas 2D, then to a still frame, then to plain HTML).
