# Code Map

This document is the maintained index of the current codebase. Update it when files, responsibilities, dependencies, routes, or data flows change.

## Top-level

| Path | Responsibility |
| --- | --- |
| `README.md` | Project overview, setup, scripts, and documentation links |
| `PROJECT-SPECS.md` | Product requirements and target architecture |
| `RESEARCH.md` | UX research behind the workspace restructure (its recommendations are implemented in PLAN-A-04 Revision 3) |
| `CONTEXT.md` | Portable handoff: routes, decisions, known gaps, next steps |
| `INSTRUCTIONS.md` | Repository-wide documentation and development rules |
| `LOG.md` | Chronological record of repository actions |
| `CODEMAP.md` | Current developer and agent index |
| `docs/plan/frontend/PLAN-A-01.md` | Landing page and shared client foundations plan (Revision 2, implemented, plus the visual redesign and scroll motion pass) |
| `docs/plan/frontend/PLAN-A-02.md` | Legal policy pages plan (Revision 2, implemented: Markdown-sourced content, contents/anchors, publishing safeguards, motion pass) |
| `docs/plan/frontend/PLAN-A-03.md` | Sign-up, login, and recovery pages plan (Revision 2, implemented: demo mode, recovery pages, presentation states, motion pass) |
| `docs/plan/frontend/PLAN-A-04.md` | Individual workspace structure and UI plan (Revision 3, implemented: workspace types, five-destination navigation, project hub, small vocabulary, scaffolding separated; section 19 lists later changes) |
| `docs/plan/frontend/PLAN-A-04A.md` | Home (`/home`): what to do today |
| `docs/plan/frontend/PLAN-A-04B.md` | Projects (`/projects`): list and timeline, template picker |
| `docs/plan/frontend/PLAN-A-04C.md` | Project page (`/projects/:projectId`): Overview, Work, Specs, Files (now Notes), History |
| `docs/plan/frontend/PLAN-A-04D.md` | Work and milestones: tasks grouped by milestone, timeline |
| `docs/plan/frontend/PLAN-A-04E.md` | Tasks (`/tasks`): Today, Upcoming, Calendar, All |
| `docs/plan/frontend/PLAN-A-04F.md` | Specs: requirements (project tab); the coverage matrix is not built |
| `docs/plan/frontend/PLAN-A-04G.md` | Library and project Files (replaced by PLAN-E-01) |
| `docs/plan/frontend/PLAN-A-04H.md` | History: changes feed and compare (project tab) |
| `docs/plan/frontend/PLAN-A-04I.md` | Documents reader (replaced by PLAN-E-01) |
| `docs/plan/frontend/PLAN-A-04J.md` | Insights (`/insights`): three honest numbers |
| `docs/plan/frontend/PLAN-A-04K.md` | Account (`/account`): profile, preferences, appearance, privacy, developer tools (one page of cards) |
| `docs/plan/frontend/PLAN-A-04L.md` | Quick add, project templates, first run, and command palette |
| `docs/testing/ux-walkthrough-checklist.md` | Checklist for the keyboard, screen-reader, zoom, motion, and first-impression checks that need a person |
| `docs/plan/frontend/PLAN-A-05.md` | UX plan (planning only): standards review, findings S1 to S11, backlog W1 to W19, decisions X1 to X8, testing plan |
| `docs/plan/backend/PLAN-B-00.md` | Backend master plan: goals, decision record (D-01 to D-18), architecture, module index and dependencies, shared domain model, delivery phases, release criteria, risks, open questions |
| `docs/plan/backend/PLAN-B-01.md` to `PLAN-B-05.md` | Foundation (layout, config, errors, DB connection), API conventions, data model and persistence, authentication and sessions, users/workspaces/preferences |
| `docs/plan/backend/PLAN-B-06.md` to `PLAN-B-13.md` | Domain modules: projects, milestones, tasks, requirements, files and storage, documents, changes/links/traceability, Home/Insights/search |
| `docs/plan/backend/PLAN-B-14.md` to `PLAN-B-17.md` | Cross-cutting: security and privacy, testing and quality, deployment and operations, frontend integration and fixture migration |
| `docs/plan/backend/PLAN-B-18.md`, `PLAN-B-19.md` | Future designs: teams and collaboration, notifications/recurrence/background jobs |
| `docs/` | Draft legal policies for owner/legal review, and `individual-workspace-guide.md` (user guide, rendered at `/help`) |
| `docs/plan/frontend/` | Frontend plan-A documents for landing, legal, auth, authenticated workspace, and protected user pages |
| `docs/PLAN-D-01.md` | Backend handoff for the Flutter/Android app (revision 2, checked against the mobile repo): sanity check, connection, auth, data shapes, endpoint map per screen, integration guide, gaps |
| `docs/PLAN-D-02.md` | Plan for connecting the Android app to the live server (phases 1 and 2 built): address, sleeping server, signing, phone checks |
| `docs/samples/` | Real API responses (snapshot, one note, templates, user, home) for client tests |
| `docs/PLAN-E-01.md` | Product change (built 2026-11-29): a notepad instead of the Library and uploads, per-account limits, and Resync's planning features in Tsumugi's look |
| `docs/DEPLOY.md` | Putting Tsumugi online: owner steps for Atlas and Render, the Vercel step, checks on the live site, limits of free hosting |
| `vercel.json`, `render.yaml` | Hosting settings: the website build, security headers, and `/api` forwarding on Vercel; the API service on Render |
| `docs/PLAN-C-01.md` | Everything that needs the owner: accounts to create, decisions, legal and release tasks, human checks (open items checklist) |
| `docs/plan/backend/` | Backend plan-B documents; each ends with an implementation status (done, partly done, or not started) |
| `Server/` | Express + MongoDB API (local MVP): `src/`, `test/`, `scripts/seed.js` |
| `scripts/dev.mjs`, `package.json` | Root helpers: `npm run setup`, `dev` (API + app together), `seed`, `test`, `migrate:notes`, `lint`, `build` |
| `client/` | React + Vite application |

## Server

Plain JavaScript (ESM), Express 5, Mongoose, Zod. Local-first: see [Server/README.md](Server/README.md).

| Path | Responsibility |
| --- | --- |
| `Server/package.json` | Dependencies and scripts (`dev`, `seed`, `test`, `migrate:notes`) |
| `Server/src/server.js` | Local entry: connects, purges old deleted records and activity (at start and daily), listens on port 3001 |
| `Server/src/app.js` | `createApp()`: headers, JSON parsing, cookies, Origin check, routers, one error handler |
| `Server/src/config.js`, `db.js`, `errors.js`, `http.js` | Environment and limits; database connection (`MONGODB_URI` or a persistent local MongoDB in `Server/.data`); `AppError`; Zod `validate()` and response helpers |
| `Server/src/middleware.js` | Session loader, `requireAuth`, Origin check, in-memory rate limits |
| `Server/src/models.js` | Schemas: users, sessions, audit, workspaces, projects, milestones, tasks (with start, prerequisites, updates, link), requirements, notes, changes, links, counters |
| `Server/src/lib/` | `dates.js` (time-zone aware "today"), `password.js` (scrypt, tokens), `serialize.js`, `templates.js`, `prerequisites.js` (loop and deleted-task rules), `recurrence.js` |
| `Server/src/services/` | Business rules: `auth`, `account` (export, sessions, deletion), `audit`, `projects`, `milestones`, `tasks` (incl. repeating, updates, prerequisites), `requirements`, `notes`, `limits` (per-account caps), `links`, `changes` (history, trimming), `insights` (Home, Insights, search, snapshot), `extras` (summaries, coverage, timeline, trace, bulk, move, calendar, CSV, vocabulary), `trash` (Recently deleted, restore, purge), `paginate`, `integrity`, `migrate-notes`, `shape` (records in the shape the frontend uses), `common` (tenant guard `scope()`, `loadProject`) |
| `Server/src/routes/` | `auth.js` (accounts, devices, export, deletion), `work.js` (workspace-wide, projects, milestones, tasks, requirements, history, trash), `notes.js`, `extras.js` (lookups, summaries, bulk, move, trace, calendar, CSV, pagination; mounted before `work.js`) |
| `Server/scripts/seed.js`, `check-integrity.js`, `migrate-notes.js` | Loads the frontend sample data into a demo account; consistency check; moves old Library data into Notes |
| `Server/eslint.config.js`, `.github/workflows/ci.yml` | Server lint rules; CI for server and client (lint, tests, build, audit) |
| `Server/test/` | Vitest + Supertest against an in-memory MongoDB: `auth`, `work`, `extras`, `notes`, `planning`, `migrate`, `integrity`, and `contract.test.js` (every route: 401 without a session, never leaks another user's records) |
| `Server/.data/`, `Server/backups/`, `Server/uploads/` | Local database, migration backups, and files kept by earlier versions (git-ignored) |

## Client

| Path | Responsibility |
| --- | --- |
| `client/package.json`, `client/test/` | Dependencies and npm scripts; `node:test` tests of the pure logic (planning, autosave, links, CSV) |
| `client/README.md` | Client commands and conventions |
| `client/index.html` | Browser document shell and Vite entry reference |
| `client/vite.config.js` | Vite configuration with the React plugin and a `/api` proxy to the local API (`API_TARGET` overrides it; one origin keeps cookies first-party) |
| `client/eslint.config.js` | ESLint flat configuration for JavaScript and JSX |
| `client/scripts/check-legal.mjs` | Pre-build check for unresolved placeholders in the legal Markdown (`npm run check:legal`); fails only when `LEGAL_STATUS` is `published` |
| `client/src/main.jsx` | React bootstrap; loads Fredoka (latin 400/700) and base/public styles; mounts `App` |
| `client/src/App.jsx` | Route table with lazy-loaded route chunks, Suspense fallback, link interception, workspace path list, redirects from the old workspace paths, unknown-route handling |
| `client/src/app/router.js` | Minimal history-API router: `useLocation`, `navigate`, same-origin link interception, focus-after-navigation flag |
| `client/src/hooks/` | `usePageMeta` (title/description/robots + heading focus), `usePreviewState` (`?preview=` demo states), `useQueryParam` (view, filter, and selection in the URL), `useMediaQuery` |
| `client/src/lib/api.js`, `session.js` | API client (envelope unwrapping, `ApiError` with field errors) and the signed-in session store (`bootstrap`, `login`, `register`, `logout`, `updateMe`); `demoRequested()` reads the `?demo` marker from the address (no storage) |
| `client/src/pages/workspace/pages/AccountExtras.jsx` | Account sections for a real account: devices, activity, Recently deleted, your data, delete account |
| `client/src/lib/markdown.jsx` | Small Markdown parser/renderer (no raw HTML, safe links only, bare addresses linked) used by the legal pages, the Help page, and note previews |
| `client/src/lib/keys.js` | OS-aware keyboard labels (Ctrl or Cmd) |
| `client/src/lib/pointerFx.js` | Shared pointer effects (cursor, parallax) for landing, auth, and legal pages |
| `client/src/components/motion/` | `Motion.jsx`: shared word-reveal and depth components |
| `client/src/components/public/` | `PublicHeader` (landing and compact), `PublicFooter` (full and compact), shared legal link list |
| `client/src/components/forms/` | Presentation-only form pieces (`TextField`, `PasswordField`, `Checkbox`, `FormBanner`, `StatusPanel`) and `PreviewDialog` |
| `client/src/pages/landing/` | `LandingPage.jsx` and `landingMotion.js` (Lenis smooth scroll, GSAP/ScrollTrigger scenes, page-thread, pointer effects) |
| `client/src/pages/NotFoundPage.jsx` | 404 page for unknown routes |
| `client/src/pages/legal/` | Policy pages rendered from `docs/*.md` (`?raw`), `legalMeta.js` (`LEGAL_STATUS`, document labels, storage inventory), `legalMotion.js` |
| `client/src/pages/auth/` | `AuthShell`, `AuthArt`, `authMotion.js`, login/register (`AuthPage`), forgot/reset (`RecoveryPage`) and route wrappers; demo mode and previewable states |
| `client/src/pages/workspace/` | Individual demo workspace (PLAN-A-04 Revision 3). `WorkspaceApp.jsx` (entry; lazy pages in a persistent shell), `WorkspaceShell.jsx` (rail with Quick add and five destinations, top bar with palette trigger and account menu, mobile bar with centre add button, developer-tools bar), `WorkspaceProvider.jsx` (preview dialog, Quick add / palette / new-project state, `q` and Ctrl/Cmd+K shortcuts), `context.js`, `nav.js`, `useWorkspaceMotion.js`. The account menu (Account, Help, developer tools, legal links) is at the bottom of the rail; the top bar has search and due-today and overdue chips; there is no footer |
| `client/src/pages/workspace/pages/` | Home, Tasks (Today / Upcoming / Calendar / All), Projects, Project (Overview / Work / Specs / Notes / History), Notes, Insights, Account, Help (renders `docs/individual-workspace-guide.md`) |
| `client/src/pages/workspace/quickadd/` | `QuickAdd.jsx`, `parse.js` (#project, day words, !), `CommandPalette.jsx`, `NewProjectDialog.jsx` (templates), `ShortcutsDialog.jsx` (`?`), `Modal.jsx` (native dialog shell); all lazy and session-only |
| `client/src/pages/workspace/components/` | Shared UI: `badges.jsx`, `layout.jsx` (page header, view tabs, Filter popover, toolbar, stat strip, split layout, detail panel), `records.jsx` (task, milestone, requirement, change rows and panels, lens block), `NoteEditor.jsx`, `NoteList.jsx`, `LinkedText.jsx`, `TaskPlanning.jsx` (start, prerequisites, updates, link), `ProjectWork.jsx` (List / Chart / Month / Both, CSV), `Gantt.jsx` and `ganttDrag.js`, `WeekStrip.jsx`, `Timeline.jsx`, `CalendarView.jsx` (keyboard-navigable month), `Toast.jsx` (Undo message), `states.jsx` |
| `client/src/pages/workspace/data/` | `fixtures.js` (one-person sample records with IDs and relationships), `store.js` (demo edits and live writes for tasks and notes, 20-step undo, toast state), `actions.js` and `liveActions.js`, `templates.js`, `selectors.js` (derived numbers), `status.js`, `format.js` (fixed demo date); pure logic: `plan.js`, `gantt.js`, `deadlines.js`, `autosave.js`, `links.js`, `csv.js`, `limits.js` |
| `client/src/styles/` | `base.css` (tokens including control border, tone, role, motion, and the dark palette), `public.css`, `landing.css`, `auth.css`, `forms.css`, `policy.css`, `motion.css`, `workspace.css`, `workspace-pages.css`, `notes.css`, `gantt.css`; route stylesheets load with their route chunk |
| `client/src/assets/` | Bundled static assets used by the client |
| `client/public/` | Static files served from the site root, including the web app manifest and home-screen icons |

## Draft legal documents

| Path | Responsibility |
| --- | --- |
| `docs/privacy-policy.md` | Draft Privacy Policy / Privacy Notice |
| `docs/terms-of-service.md` | Draft Terms of Service / Terms and Conditions |
| `docs/cookie-and-local-storage-policy.md` | Draft Cookie & Local Storage Policy |
| `docs/individual-workspace-guide.md` | User guide for the individual workspace; imported by `pages/workspace/pages/HelpPage.jsx` with `?raw` |

## Runtime flow

```text
client/index.html
  -> client/src/main.jsx (fonts, base.css, public.css)
    -> client/src/App.jsx (useLocation + lazy route chunks)
      -> pages/landing | pages/auth | pages/legal | pages/workspace | pages/NotFoundPage
         (each imports its own stylesheet from src/styles/)
```

Vite serves the client during development (proxying `/api` to the API on port 3001) and bundles it into `client/dist` for production. In-app links navigate without reloading the document.

Signed-in flow: `WorkspaceApp` checks the session (`lib/session.js`); signed out goes to `/login?next=…`; signed in loads `GET /api/v1/workspace/snapshot` into `pages/workspace/data/store.js` ("live mode"), so the existing selectors work unchanged. Task changes are optimistic with Undo; notes save as you type (`data/autosave.js`, with a revision check); other writes go through `quickadd/ActionDialogs.jsx` and `data/liveActions.js`, then the snapshot is refreshed. `/demo` (redirects to `/home?demo=1`) opens the permanent no-account sample workspace (fixtures, nothing saved); `app/router.js` carries the `?demo` marker through in-workspace navigation, so reloads and shared links stay in the demo.

## Current gaps

- No email: there is no verification and no password recovery (the recovery pages are still demo-only). See [PLAN-B-04](docs/plan/backend/PLAN-B-04.md).
- The API is local-only: no deployment, TypeScript, or OpenAPI. Each plan in `docs/plan/backend/` lists what is built and what is not.
- The UI derives progress, health, and coverage from the snapshot with its own selectors; the server has the same definitions (`services/insights.js`) but they are not yet the UI's single source.
- A single local MongoDB has no transactions, so multi-record deletes and change recording are not atomic.
- Legal pages remain drafts (`LEGAL_STATUS = 'draft'`, `noindex`) pending owner and legal review; the build warns about unresolved placeholders.
- Not yet done: user testing, a screen-reader pass, reduced-motion review, and checks at 390 and 1536px.
- No team workspace exists; it is a planned, separate workspace type (PLAN-B-18).
