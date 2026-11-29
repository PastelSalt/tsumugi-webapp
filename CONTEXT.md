# Tsumugi Continuation Context

> Portable handoff for continuing work on another device or with another agent.
>
> **Last updated:** 2026-11-29

## How to resume

The product now runs end to end **locally**: an Express + MongoDB API in `Server/` and the React app, with real accounts, saved projects, tasks, requirements, notes, and history. It stores text only: no uploads. The no-account sample workspace is a **permanent feature** at `/demo` (see Decisions on record). Start it with `npm run setup` then `npm run dev` (see README). Read this file, then [`CODEMAP.md`](CODEMAP.md) for the file index and the newest entries of [`LOG.md`](LOG.md) for what changed last. Nothing is committed unless the owner asks.

Rules that apply to all work:

- MVP scope decided 2026-11-16: strictly MERN, local database, individual accounts only, no email, no third-party sign-in or services, no deployment. Team accounts are a separate matter (PLAN-B-18).
- Signed in, everything saves through the API; the workspace is loaded as one snapshot into `data/store.js` (live mode). Task and note changes are optimistic with Undo (Ctrl/Cmd+Z, 20 steps); note text saves as you type. In demo mode (`/home?demo`) nothing is saved: write actions open a **Preview** dialog and Quick add/templates are session-only.
- The individual workspace never shows team concepts (people, assignees, roles, access). A team workspace is a future, separate type.
- Keep `LOG.md`, `CODEMAP.md`, and `README.md` current with every change ([`INSTRUCTIONS.md`](INSTRUCTIONS.md)).
- Visual language: Fredoka, warm paper canvas, flat colour (no gradients), ink outlines for selected elements, pastel accents, Lucide icons, 12px minimum text, targets of at least 24px, restrained motion that respects `prefers-reduced-motion`.
- Run `npm run lint` and `npm run build` from `client/` after client changes, and `npm test` from the repo root after server or `data/` changes; check changed pages in a browser at phone and desktop widths.
- Backend plans (`docs/plan/backend/PLAN-B-*`) each end with an implementation status. Keep them current when you build or change a module.

## Product and repository

- Product: **Tsumugi**, a creative and technical production-management platform by Moeko Works. Repository: `PastelSalt/tsumugi-webapp` (imported from the original class activity repository; its history was not carried over). The project is now developed as a Moeko Works product and is planned to be open source.
- Stack: Vite, React 19, JavaScript/JSX, GSAP (landing, auth, legal, restrained workspace motion), Lenis (landing only), Lucide, Fredoka.
- Routing is a small history-API router in `client/src/app/router.js` and a route table in `client/src/App.jsx` (not React Router). API client and session: `client/src/lib/api.js`, `session.js`. Server layout: see `Server/README.md`.
- Client commands run from `client/`: `npm run dev`, `npm run lint`, `npm run build`, `npm run preview`, `npm run check:legal`.

## Routes

| Route | Page |
|---|---|
| `/` | Landing |
| `/demo` | Entry to the no-account sample workspace (redirects to `/home?demo=1`) |
| `/login`, `/register`, `/forgot-password`, `/reset-password` | Sign-in and sign-up (recovery pages are still demo-only; no email yet) |
| `/privacy-policy`, `/terms-of-service`, `/cookie-and-local-storage-policy` | Draft legal pages from `docs/*.md` |
| `/home` | Workspace Home |
| `/projects`, `/projects/:projectId` | Projects (cards, Timeline) and the project page (Overview, Work with List / Chart / Month / Both, Specs, Notes, History) |
| `/tasks` | Tasks (Today, Upcoming, Calendar, All) |
| `/notes` | Notes (`?note=` opens one). `/library` redirects here |
| `/insights` | Insights |
| `/account` | Account and preferences |
| `/help` | Help, rendered from `docs/individual-workspace-guide.md` |

Old workspace paths redirect: `/dashboard` to `/home`, `/milestones` to `/projects?view=timeline`, `/requirements` and `/revisions` to `/projects`, `/assets`, `/documentation`, and `/library` to `/notes`, `/reports` to `/insights`, `/settings` to `/account`. Demo project IDs: `project-garden`, `tsumugi-api`, `color-and-memory`, `atlas-zine`, `sketchbook-sprint`, `field-notes-2025` (archived). Unknown project IDs show a "project not found" state.

## Where things are

- Workspace code: `client/src/pages/workspace/` (shell, provider, pages, components, `quickadd/`, `data/`). Sample data is `data/fixtures.js`; every derived number lives in `data/selectors.js`; the demo date is fixed at 2026-11-12 in `data/format.js`.
- Plans: `docs/plan/frontend/PLAN-A-01` to `PLAN-A-04L`, each with an implementation-status section, and `PLAN-A-05` (UX plan: everything that does not need a person is built (W1 to W9, W11, W12, W13 partly, W15, W16, W19); what is left needs people: the walkthroughs in `docs/testing/ux-walkthrough-checklist.md`, a real dark-mode device check, the user sessions (W17), the Home title test (W18), and W14 only if sessions show the Quick add syntax is missed).
- Research behind the workspace restructure: [`RESEARCH.md`](RESEARCH.md).
- User-facing guide (single source for the Help page): [`docs/individual-workspace-guide.md`](docs/individual-workspace-guide.md).

## Decisions on record

- **Text only, with limits (owner, 2026-11-29).** Stored uploads cost too much to keep for other people, so Tsumugi has no file or image uploads. The Library is a personal notepad. Resync's planning features were brought in with Tsumugi's look. The nine choices (no saved-link records, no note versions, requirements proven by Met and Verified, no "For review" status, Undo instead of confirmations, no custom themes, no team features, a `SIGNUPS_OPEN` switch, reuse of Resync's logic) are in [PLAN-E-01](docs/PLAN-E-01.md) section 2. **Do not add uploads or file storage without the owner.**
- **Mobile may use the network after sign-in (owner, 2026-11-16).** The mobile app's "play-demo" rule is narrowed: only the signed-in path networks and stores; the demo path stays offline. The mobile update follows `docs/PLAN-D-01.md`; the mobile repository itself is edited by whoever owns it (this repository only documents the backend side).
- **The demo is permanent (owner, 2026-11-16), on the website and in the mobile app, including in production.** It is how a curious visitor sees the product without an account. Rules: it runs on the bundled sample data and sends nothing to the server; it stores nothing in the browser (the `?demo` marker lives in the address and `navigate()` carries it along, so reloads and shared links stay in the demo); it is always labelled (Demo chip, banner, "Preview only" dialogs); it must stay accessible (keyboard, screen reader, phone width); and every new workspace feature must either work in demo mode or open a "Preview only" dialog there. Entry points: landing page (header and two buttons), sign-in page, 404 page, and `/demo`.

- The workspace is organised by what the person is doing: five destinations (Home, Projects, Tasks, Notes, Insights), Account in the rail footer menu, Quick add and the command palette (`Q`, `Ctrl/Cmd+K`) always reachable. There is no page footer; legal links are in the account menu.
- Record types: assets and documents were merged into File (2026-11-14), and File was replaced by **Note** on 2026-11-29 (below). Revisions are **Changes**.
- About 15 status labels in one small vocabulary (`data/status.js`).
- Developer scaffolding (preview states, reset sample data) is hidden behind `?dev`, the account menu, or Account.
- Calendar is a Tasks view, not a sixth destination.
- The workspace has a Light/Dark/Follow-my-device theme (default follows the device; landing and auth stay light). The web follows the mobile app's design tokens (`tsumugi-mobile/docs/REFERENCE-WEB-ALIGNMENT.md`). Degrees A and B are done (tokens, 3:1 control borders via `--control-border`, tone variables, reduced-motion swap, text scale); the opt-in dark palette exists but has no switch. Degree C is done for the safe items (colour only for exceptions, quiet buttons, no duplicate titles, Home headline, two-line task rows, project Overview order, Library list default). Open: grouped lists with counts and sticky headers, in-place actions with Undo, quick-add chips, settings that apply at once, the tip, workspace motion, and the theme switch (degrees D to F).

## Known gaps and next steps

- **[PLAN-E-01](docs/PLAN-E-01.md) is built (2026-11-29)** and merged into `main`. The owner confirmed on 2026-11-29 that reusing Resync's logic is fine.
- **Hosting:** website on Vercel (project `tsumugi-webapp`), API on Render, database on MongoDB Atlas. **Deployed 2026-11-30:** https://tsumugi-webapp.vercel.app, API `https://tsumugi-moekoworks-api-mnlt.onrender.com`. Left (see [`docs/DEPLOY.md`](docs/DEPLOY.md)): check a signed-in account and `TRUST_PROXY`, close sign-up once the owner's account exists, give the server a database user with fewer rights.
- Old data on this computer: `npm run migrate:notes -- --apply` has been run (12 notes created, backup in `Server/backups/`); `--drop-old` has not, so the old Library collections are still in the local database. `npm run seed` rebuilds the demo account with the new task fields.
- Left for later from PLAN-E-01: a bar chart in the mobile app; the landing page still tells the older story (revisions and deliverables); `client/public/favicon.svg` is still the Vite default.
- **Next backend steps** (see the master plan, section 16): email verification and password recovery (needs an email provider), deployment ([`docs/DEPLOY.md`](docs/DEPLOY.md)), OpenAPI, idempotency keys and `If-Match`, a CSRF token, TypeScript, moving the UI's derived numbers to the server.
- The local database cannot do transactions (single `mongod`), so cascades are not atomic; `npm run check:integrity` finds and repairs the damage. Rate limits are in memory.
- Built since the first MVP pass: Recently deleted and restore, devices and activity, export and account deletion, repeating tasks, calendar export, pagination, bulk and move, trace, per-account limits, server lint, CI, the all-routes authorization test.
- Not built from the workspace plans: Account view tabs, a task row menu, bulk actions.
- Not yet done: user testing against the success measures in PLAN-A-04 section 14, a screen-reader pass, reduced-motion review, and checks at 390 and 1536px.
- Legal pages are drafts (`LEGAL_STATUS = 'draft'`, `noindex`); `npm run check:legal` warns about unresolved placeholders. Update them if the real service stores anything new.
- Open product questions are in RESEARCH.md section 8 (one individual workspace per account or several, converting to a team later, read-only sharing and export).
