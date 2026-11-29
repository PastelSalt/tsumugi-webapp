# Tsumugi API (local MVP)

Express 5 + Mongoose + Zod, plain JavaScript (ESM). Everything runs on your computer. See the [backend master plan](../docs/plan/backend/PLAN-B-00.md) for the design and what is and is not built yet.

## Run it

From the repository root:

```bash
npm run setup   # once
npm run dev     # API on http://localhost:3001/api/v1 and the web app on http://localhost:5173
npm run seed    # optional demo account: demo@tsumugi.local / demo-password-1
npm test        # server and web tests
npm run lint    # ESLint
npm run check:integrity --prefix Server   # consistency check of stored data (add -- --fix to repair)
npm run migrate:notes   # old Library data into Notes: reports only (add -- --apply, later -- --drop-old)
```

From `Server/` alone: `npm run dev`, `npm run seed`, `npm test`.

**Database.** With no `MONGODB_URI`, the server uses a MongoDB stored in `Server/.data/db` on port 27018. The first run downloads the MongoDB engine once (through `mongodb-memory-server`); after that it works offline. If a database is already running on that port (for example the API is running and you start `npm run seed`), other processes join it. Set `MONGODB_URI` (see `.env.example`) to use a MongoDB you installed yourself.

**Phone or emulator.** The API listens on this computer only by default. Set `HOST=0.0.0.0` in `Server/.env` to let the Android emulator (`http://10.0.2.2:3001`) or a phone on your Wi-Fi reach it; see [PLAN-D-01](../docs/PLAN-D-01.md).

**Text only.** There are no uploads and no file storage ([PLAN-E-01](../docs/PLAN-E-01.md)). `Server/uploads/` matters only for files kept by earlier versions: deleting an account removes that account's folder. The migration writes backups to `Server/backups/`. `.data`, `uploads`, and `backups` are git-ignored.

**Settings.** All optional, in `Server/.env`. `SIGNUPS_OPEN=false` stops new accounts (`403 auth.signups_closed`); existing accounts keep working.

## Layout

```text
src/
├── app.js           createApp(): middleware, routers, error handler
├── server.js        local entry: connect, purge old deleted projects, listen
├── config.js        environment and limits
├── db.js            connect to MONGODB_URI or the local persistent database
├── errors.js        AppError and helpers (one error envelope)
├── http.js          validate(), response helpers, shared Zod pieces
├── middleware.js    session loader, requireAuth, Origin check, rate limit
├── models.js        all Mongoose schemas
├── lib/             dates (time zones), passwords and tokens, serialization, templates, prerequisites, recurrence
├── services/        business rules: auth, account, audit, projects, milestones, tasks,
│                    requirements, notes, limits, links, changes, insights, extras (summaries,
│                    bulk, move, trace, calendar, CSV), trash, paginate, integrity, migrate-notes,
│                    shape
└── routes/          auth.js (accounts, devices, export, deletion), work.js (projects, milestones,
                     tasks, requirements, home, insights, search, snapshot, history, trash), notes.js,
                     extras.js (lookups, summaries, bulk, move, trace, calendar, CSV, pagination,
                     vocabulary)
scripts/seed.js      demo data from the frontend fixtures
scripts/migrate-notes.js     old Library data into Notes
scripts/check-integrity.js   consistency checker
test/                Vitest + Supertest against an in-memory MongoDB (auth, work, extras, notes, planning,
                     migrate, integrity, and the all-routes authorization contract)
```

## Conventions

- Base path `/api/v1`. Success: `{ "data": … }`. Failure: `{ "error": { "code", "message", "details?" } }`. Clients branch on `code`.
- Every request body, query, and path parameter is validated with Zod; unknown fields are rejected.
- Authentication is a session cookie (`tsumugi_sid`, `HttpOnly`, `SameSite=Lax`). Only a hash of the token is stored. Write requests from another origin are rejected.
- Every query is scoped to the signed-in workspace. Another user's record is always `404`, never `403`.
- Dates are `YYYY-MM-DD` strings in the person's time zone; "today" is computed on the server.
- Deleting is soft (`deletedAt`) and can be undone for projects, tasks, milestones, requirements, and notes. A project delete cascades (its notes too) and restores exactly.

## Endpoints

All except `health` and the auth routes need a session.

| Area | Endpoints |
|---|---|
| Health, vocabulary | `GET /health`, `GET /vocab`, `GET /metrics/definitions` |
| Account | `POST /auth/register`, `/auth/login`, `/auth/logout`, `GET /auth/session`, `POST /auth/change-password`, `GET/PATCH /me`, `GET/PATCH /workspace` |
| Devices and activity | `GET /auth/sessions`, `DELETE /auth/sessions/:id`, `POST /auth/logout-all`, `GET /auth/activity` |
| Your data | `GET /me/export` (JSON download), `POST /me/delete` (password + `confirm: "DELETE"`), `GET /calendar.ics` |
| Whole workspace | `GET /workspace/snapshot`, `GET /home`, `GET /insights`, `GET /search?q=`, `GET /templates` |
| Projects | `GET/POST /projects`, `GET/PATCH/DELETE /projects/:id`, `GET /projects/by-slug/:slug`, `/projects/recent`, `/projects/:id/summary`, `/projects/:id/coverage`, `/projects/:id/timeline`, `/projects/:id/tasks.csv`, `POST /projects/:id/open` |
| Milestones | `GET/POST /milestones`, `PATCH/DELETE /milestones/:id` |
| Tasks | `GET/POST /tasks`, `GET/PATCH/DELETE /tasks/:id` (incl. `start`, `due`, `prerequisiteIds`, `link`, `recurrence`), `POST /tasks/:id/updates`, `DELETE /tasks/:id/updates/:updateId`, `POST /tasks/bulk`, `POST /tasks/:id/move`, paginated `GET /page/tasks` |
| Requirements | `GET/POST /requirements`, `GET/PATCH/DELETE /requirements/:id`, `GET /requirements/by-key/:projectId/:key` |
| Notes | `GET /notes?projectId=&q=` (`projectId=none` for notes outside projects; no bodies), `POST /notes`, `GET /notes/usage`, `GET/PATCH/DELETE /notes/:id` (a change of title or text needs `baseRevision`), `GET /notes/:id/export` |
| History and trace | `GET /changes`, `PATCH /changes/:id` (reviewed), paginated `GET /page/changes`, `GET /records/:type/:id/trace` and `/links` |
| Recently deleted | `GET /trash`, `POST /trash/:type/:id/restore` (also `POST /projects/:id/restore`, `POST /tasks/:id/restore`) |

## Rules worth knowing

- A requirement can be `Met` only when every acceptance criterion is met; unticking a criterion reopens it; `verified` needs `Met`.
- Links join a task and a requirement of the same project and workspace. History entries remember up to 20 related records of each kind.
- Notes have a `revision`; saving from old text is refused with `412 version_mismatch`, which returns the current title and text. No older versions are kept.
- A task's start date cannot be after its due date (moving only the due date earlier brings the start with it). Prerequisites stay in one project and cannot form a loop; they inform and never block.
- Finishing a repeating task creates the next one (never in the past; month ends clamp). Anything deleted stays restorable for 30 days, then is purged.
- Archived projects are read-only (`409 project.archived`).
- Links and note exports accept text only; a task's link must be `http` or `https`.

## Limits per account

Set in `src/config.js` (`LIMITS`) and enforced in `services/limits.js` and `services/notes.js`. Live records count; deleted ones get an equal allowance until they are purged. Growth is refused with a plain message (`422`); shortening, finishing, and deleting always work.

| Code | Limit |
| --- | --- |
| `limit.projects`, `limit.tasks` | 100 projects, 2,000 tasks |
| `limit.notes`, `note.too_long` | 500 notes, 2 MB of note text, 50,000 characters per note |
| `limit.links` | 10,000 requirement–task links |
| `limit.updates` | 100 progress updates per task, 1,000 characters each |
| `limit.storage` | 10 MB of the person's own writing across projects, milestones, tasks, requirements, and notes |
| (trimmed, not refused) | Newest 1,000 history entries; activity records for 90 days (daily purge) |

Task notes accept up to 5,000 characters; longer notes saved by earlier versions are kept until edited. Note saves are limited to 120 a minute per account.

## Not built yet

Email (verification and password recovery), OpenAPI, idempotency keys and `If-Match`, TypeScript, deployment. Each is tracked at the end of its plan in `docs/plan/backend/`.
