# AGENTS.md

Guidance for AI agents working in this repo. See `README.md` for the project overview.

## What this is

A private Next.js site for tracking baby stuff and storing photos, styled as a
**Mac OS 9 Platinum** desktop. The desktop holds app icons; opening one launches
a classic OS 9 window. Apps so far: **Up Next** (what's next on the TRMNL display, and a
word from Leo; `app/components/today/`), **My Day** (sleep/feeding/diapers: log them, see
the day and the plan, page back through past days), **My Photos** (the pictures on the EO
frame), **My Food Blog** (`food-journal/` in code), **My Milestones** (his firsts), plus
**About This Baby** in the Apple menu. Up Next and About This Baby share their copy with the
display via `platinum/model.ts`. Icons: `trmnl/art/icons.py`.

The framing is that this is **Leo's own 90s computer** in his room — he "runs"
his life from it (he can't; he's a baby; that's the joke). Write all
user-facing copy from his first-person point of view: *My Day*, *My
Photos*, not "Baby Tracker." Keep that voice playful and consistent.

## Design intent

- **Faithful to the Platinum vocabulary, tuned for touch.** Match real Platinum
  chrome — title bars, window controls, scrollbars, two-tone beveled borders,
  the Charcoal/Geneva font feel. But this is a primarily-iPhone app, so we don't
  chase a 72-DPI pixel grid: text antialiases normally, touch targets are
  generous, and the UI scales as one unit. When unsure about the *look*, copy
  real OS 9; for sizing/usability, favor the phone. `DESIGN.md` is the source of
  truth — read it before styling.
- **Scaling:** size type and spacing in `rem`, borders and radii in `px`. The
  whole UI scales from the root `font-size` on `html` (~18px on phones, smaller
  on desktop). Never use `zoom` or `transform: scale` — it blurs hairlines.
- The desktop metaphor is core: shortcuts launch windowed apps. Keep that mental
  model intact when adding features.
- Playful, but not cluttered. It's for two parents, not a product.

## Conventions

- Next.js App Router. Keep retro UI primitives (window, button, field, checkbox,
  segmented control, etc.) as shared, reusable components in `app/components/ui/`
  — don't re-style chrome per app. Bevel tokens live in `app/components/ui/bevel.ts`.
- **Data lives in Neon (serverless Postgres).** Access it only through the
  server-only Data Access Layer (`data/*`, `lib/db.ts`), exposed to the client as
  thin Server Actions (`app/**/actions.ts`). `DATABASE_URL` and the `neon()`
  client never reach a client bundle — `data/*` and `lib/*` start with
  `import "server-only"`, and actions return DTOs, not raw rows. Validate action
  input with Zod at the DAL boundary.
- Auth is deferred but gated: every DAL function awaits `assertAuthorized()`
  (`lib/auth.ts`) — the single seam where a household PIN drops in. Keep it
  private; no public/unauthenticated access.
- **Timestamps are stored UTC, displayed in the viewer's local timezone.** Use DB
  `now()` for "happening now"; convert local form input to UTC via `toISOString()`.
  (Cross-timezone viewing shows the viewer's wall clock — fine for one household.)
  Migrations are append-only `db/*.sql`, applied by `npm run db:migrate`.
- **Photos live on the EO frame, not here.** It's an HTTP appliance on the LAN (`~/projects/eo`,
  `docs/eo-api.md` there). `data/photos.ts` reads its playlist and passes changes on;
  `lib/photo-store.ts` keeps copies so the gallery is fast and works when the frame is off.
  Refer to a picture by its id (a hash of its bytes). The old `photos` table is empty and unused.
- **TRMNL display:** the e-ink screen in the house is drawn from `/trmnl/screen` and
  pushed through LaraPaper; read `trmnl/README.md` before touching `lib/trmnl/`. It's a
  fixed 1872×1404, 16-gray panel, so its designs use `px`, not the phone rules above.

## Scope

- Private to one household. Don't add multi-tenant, accounts, or sharing flows
  unless asked.
- Ask before pulling in heavy dependencies or new infrastructure.

## Tooling

- **Node:** requires Node ≥20.9 (Next.js 16). This machine defaults to Node 16 —
  use nvm (`nvm use 22`) before running `npm`/`next`.
- **Design system:** `DESIGN.md` is the source of truth for the Platinum look.
  After editing it, run `npm run design:lint`, then `npm run design:export` to
  regenerate `app/platinum.theme.css` (imported by `app/globals.css`) and the
  token JSON files. Don't hand-edit the generated files.

<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->
