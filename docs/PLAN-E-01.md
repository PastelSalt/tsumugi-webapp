# PLAN-E-01 — Notes Instead of Files, and Resync's Planning Features

**Status:** ✅ Built 2026-11-29 (all six phases) · **Written:** 2026-11-29 · **Series:** PLAN-E is the product-change series. · What differs from the plan and what was not verified is in [section 17](#17-implementation-status).

**Goal.** Two changes, in this order:

1. **Replace the Library with Notes**, a personal notepad. A note can belong to a project or stand alone. Tsumugi stops accepting image and file uploads altogether.
2. **Bring Resync's planning features into Tsumugi**, drawn in Tsumugi's own look.

The stack stays MERN.

**Why (owner, 2026-11-29).** Stored uploads cost money to keep once other people use the site, even on a free tier at first, and few people would go to the effort of uploading files here.

---

## 1. Summary

| Area | Today | After |
| --- | --- | --- |
| Library | Uploaded files, saved links, and Markdown documents with versions; everything belongs to a project | **Notes**: text only, optionally tied to a project |
| Uploads | Up to 100 MB per file, 1 GB per account, stored on disk | None. No upload route, no file storage, no storage provider |
| Requirements | A gap if there is no task or no **final file** | A gap only if there is no task |
| Project views | Task groups and a milestone timeline | Task groups, **Gantt chart**, **month**, or both |
| Tasks | Due date, status, priority, subtasks, repeat | Adds **start date**, **prerequisites**, **progress updates**, one **link** |
| Hosting cost drivers | File storage and its transfer, plus the database | The database and web hosting only, with per-account limits |

## 2. Decisions

**The owner accepted every recommendation on 2026-11-29.** Call 9 still needs one action: confirm with the Resync group before Tsumugi or its repository goes public ([PLAN-C-01](PLAN-C-01.md) C1-30).

| No. | Question | Recommended | Why |
| --- | --- | --- | --- |
| 1 | Keep saved web links as their own records? | No. Addresses typed in a note or a task become clickable, and a task gets one **Link** field | Same use, nothing extra to maintain |
| 2 | Keep version history for notes? | No. A revision number still stops one device from overwriting another | Every version stores the whole text again, which is the next largest cost |
| 3 | What proves a requirement now that final files are gone? | Its **Met** and **Verified** marks, as today. Only the "no final file" gap is removed | Nothing new to learn |
| 4 | Add Resync's **For review** status? | No. Keep **To do, Doing, Done** and the **Blocked** flag | One person rarely reviews their own work; changing statuses also breaks the mobile app |
| 5 | Resync asks "are you sure?" before every change. Adopt that? | No. Keep Tsumugi's instant change with **Undo** | Retains how Tsumugi feels |
| 6 | Add Resync's dark green and custom color themes? | Not now | You asked to retain Tsumugi's visuals |
| 7 | Add team features: several people responsible, Team view, member colors, announcements? | No | Accounts are individual; teams stay a separate matter ([PLAN-B-18](plan/backend/PLAN-B-18.md)) |
| 8 | Add a switch that closes sign-up (`SIGNUPS_OPEN=false`)? | Yes | The simplest control over cost: nobody new can join until you allow it |
| 9 | Is it all right to reuse Resync's logic in Tsumugi, which is MIT and meant to be public? | Please confirm with your group before Phase 4 | Resync is a private repository built for your group. No names, data, or backups are copied either way |

---

## Part A — Notes

## 3. Behavior

| Point | Rule |
| --- | --- |
| Owner | Every note is private to the account that wrote it |
| Project | Optional. A note can be independent, moved into a project, or taken out again |
| Content | A title and plain text. Markdown works in **Preview** (headings, lists, bold, links). No images, no attachments |
| Saving | Automatic, about 1.5 seconds after typing stops, and on leaving the note. The editor shows **Saving…**, **Saved**, or **Not saved — Retry** |
| Two devices | A save made from old text is refused. The editor offers **Keep mine** or **Use theirs** |
| Organising | Pin to the top, tags, search by title, text, and tags |
| Deleting | Goes to **Recently deleted** for 30 days, with **Undo** |
| Project deleted | Its notes go and come back with it |
| Project archived | Its notes are read-only until it is unarchived |
| Export | One note as a `.md` file; all notes in the account's JSON export |
| Demo | Sample notes. Typing works but is kept in memory only and is gone on reload |
| History | Notes add no entries to project History: autosave would flood it |

## 4. Screens

Same Tsumugi styles, navigation, and motion. The destination **Library** becomes **Notes**; `/library` redirects to `/notes`.

```text
Notes                                                    [New note]
[Search notes]   [All | No project | Project ▾]   [Tags ▾]
+---------------------------+  +----------------------------------------+
| PINNED                    |  | Defense preparation                    |
|  Defense preparation      |  | Project: Project Garden ▾   Pin  ⋯     |
|    Project Garden · today |  | [Write | Preview]                      |
|---------------------------|  |                                        |
|  Reading list             |  | ## Questions to expect                 |
|    No project · 12 Nov    |  | - Why this scope?                      |
|  Chapter two ideas        |  |                                        |
|    Story Bible · 10 Nov   |  |                     Saved · 1,204/50,000|
+---------------------------+  +----------------------------------------+
```

- **Phone:** the list, then the note full screen with a back arrow. The bottom bar shows **Notes**.
- **Project page:** the **Files** tab becomes **Notes**, showing that project's notes; **New note** fills in the project.
- **Quick add, command palette, search:** "Add file" becomes **New note**; search results include notes.
- **First use:** "Write your first note" with the button.

## 5. Data and API

New collection `notes`, replacing `files`, `docs`, and `docversions`.

| Field | Rule |
| --- | --- |
| `workspaceId` | Required; every query is scoped to it, as today |
| `projectId` | Optional (`null` = independent); must be the owner's own live project |
| `title` | Up to 200 characters; "Untitled note" if empty |
| `body` | Up to 50,000 characters; no null characters |
| `bytes` | Worked out by the server, for the account limit |
| `tags` | Up to 20, each up to 30 characters |
| `pinned` | Yes or no |
| `revision` | Starts at 1, rises with each change of title or text |
| `deletedAt`, `deletedBatchId`, `createdAt`, `updatedAt` | As other records |

| Route | Does |
| --- | --- |
| `GET /notes?projectId=&q=` | List without bodies, with a short excerpt; `projectId=none` for independent notes |
| `POST /notes` | Create |
| `GET /notes/:id` | One note with its body |
| `PATCH /notes/:id` | Change. `baseRevision` is required with `title` or `body`; stale gives `412 version_mismatch` with the current text |
| `DELETE /notes/:id` | Move to Recently deleted |
| `GET /notes/:id/export` | Download as Markdown |
| `GET /notes/usage` | Bytes and notes used, and the limits |

**Snapshot.** `GET /workspace/snapshot` gains `notes` **without bodies**, so the download stays small however much someone writes. The mobile app was updated in the same pass, so the `files` list is gone.

## 6. Limits that keep it affordable

Removing uploads removes the largest cost. Hosting still has limits:

- MongoDB Atlas's free cluster holds about **512 MB** as a hard cap, with limits of about 100 operations per second and 10 GB of transfer per period ([Atlas free cluster limits](https://www.mongodb.com/docs/atlas/reference/free-shared-limitations/)).
- Vercel's Hobby plan is for **non-commercial, personal use** ([fair use guidelines](https://vercel.com/docs/limits/fair-use-guidelines)). If Tsumugi ever earns money, that plan no longer applies.

Check both pages again before deploying.

| Limit per account | Value | Before |
| --- | --- | --- |
| Everything the person wrote (projects, milestones, tasks, requirements, notes) | **10 MB** (20 MB counting deleted items) | No limit |
| Note text | 50,000 characters per note, 2 MB in total, 500 notes | 200,000 characters per document, no total |
| Tasks | 2,000, with notes up to 5,000 characters | No count limit, 20,000 characters |
| Progress updates | 100 per task, 1,000 characters each | New |
| Projects | 100 | No limit |
| Requirement–task links | 10,000 | No limit |
| History entries | Newest 1,000 kept, each remembering up to 20 related records of each kind | Kept forever |
| Sign-in and activity records | 90 days | Kept until the account is deleted |
| New accounts | On or off with `SIGNUPS_OPEN` | Always open |

**Measured on the sample data (2026-11-29).** A stored task is about 500 bytes, a project 590, a requirement 470, a note 400 plus its text, a history entry 240, a link 220. The whole sample account is about 30 KB.

**What that means (estimates).** An ordinary account should stay around 1 MB, so 512 MB is room for a few hundred people. The first draft of this plan put a full account at about 13 MB. That was wrong: progress updates, milestones, and requirements had no overall bound. The 10 MB cap and the link limit were added to fix it. Counting deleted items, history, links, and indexes, a deliberately filled account could still take a few tens of MB, so the free cluster holds only about two dozen of those. Watch the database size, and use `SIGNUPS_OPEN=false` when it grows.

Reaching a limit gives a plain message and never deletes the person's writing; shortening, finishing, and deleting always work. History and activity records past their limit are removed.

## 7. What is removed or changed

| Part | Change |
| --- | --- |
| Server | Remove the upload, link, download, replace, move-file, and storage-usage routes; `sniff.js`; the `File`, `Doc`, and `DocVersion` models; `UPLOAD_DIR`; the file size and quota limits; the `multer` and `diff` packages |
| Links between records | Remove `satisfies` and `attached` (both involve files). `implements` and `affects` stay |
| Requirements and Insights | Gaps stop counting final files; the coverage table drops its **Final file** column. Completion stays **Met and Verified**, and the Insights definition (which today also mentions a task and a final file) is corrected to say so |
| History | Document comparison goes; old file and document entries are removed by the migration |
| Search, trash, export, account deletion, integrity check, seed | Use notes instead of files and documents |
| Web | `LibraryPage` becomes `NotesPage`; the document reader becomes a note editor; remove the Add file dialog, file tiles and panels, file kinds, and the sample files |
| Tests | Replace file and document tests; keep the check that every route refuses other people's records |

## 8. Moving existing data

`npm run migrate:notes` (`Server/scripts/migrate-notes.js`) only reports what it would do unless told otherwise.

1. `-- --apply` first writes a JSON backup of the old records to `Server/backups/`, then creates the notes. Running it again creates nothing twice.
2. Each document becomes a note with its latest text, title, tags, and project, under the same id. Older versions are not carried over. Text too long for one note is split.
3. Saved links and the names of uploaded files become one note per project, **Saved links**, tagged `from-library`.
4. `-- --drop-old` backs up again, then removes the old collections, the links that pointed at files, and file history entries. The uploads folder is never touched.

---

## Part B — Resync's features

Read from `../resync` on 2026-11-29: its project specs, main plans, database schema, shared task rules, and chart math. The app was not run.

## 9. What comes over

| Resync feature | Tsumugi today | Decision |
| --- | --- | --- |
| Gantt chart with Day, Week, and All zoom | Milestone-only timeline | **Bring** |
| Drag a bar to change dates | No | **Bring** (mouse only) |
| Drag a task onto a milestone | No | **Bring** (mouse only) |
| Chart, Month, or Both | Month calendar on the Tasks page only | **Bring** into the project page |
| Next up (next five deadlines) | No | **Bring** |
| Prerequisites | Milestones can follow one another; tasks cannot | **Bring** |
| Task start date | No | **Bring** |
| Short dated updates on a task | No | **Bring** |
| One link per task; clickable addresses | Saved links in the Library; Markdown links in documents | **Bring** |
| Warning when tasks end after the project's target date | No | **Bring**, using the project's end date |
| Week strip on Home | No | **Bring** |
| Task list export as CSV | JSON export and calendar file | **Bring** |
| Add to home screen | No | **Bring** (free, helps phone use) |
| Milestones, project archive, search, history, trash, Undo, backup download, tutorial | Already present | **Keep Tsumugi's**; update the Help page |
| Dark and light theme | Present | Keep |
| Pick your name instead of signing in | Real accounts | **Skip**: weaker than what Tsumugi has |
| Several people responsible, Team view, member colors, announcements | None | **Skip** (call 7) |
| For review status; confirm before every change; custom themes | None | **Skip** (calls 4 to 6) |
| Nightly backup job | None | Decide with deployment |

## 10. How each one behaves

**Start date.** Optional, never after the due date. A task with only a due date is a one-day bar on that day. A task with no due date is listed under **No date** below the chart. Quick add is unchanged.

**Project page.** The **Work** tab offers **List**, **Chart**, **Month**, and, on computers, **Both**. The choice stays in the address. Phones get **List**, **Chart**, and **Month**. This replaces the milestone timeline inside a project; the all-projects timeline stays.

```text
Work    [List | Chart | Month | Both]   [Show done]   < Today >  [Day | Week | All]  Key
+---------------------------+--------------------------------------------------+
| Task              Due     | Nov                        Dec                   |
| ◇ Chapter one review      |          [============◇]                         |
|    Review opening   today |        (=====)                                   |
|    Reconcile names  13 Nov|             (===)                                |
| ◇ No milestone            |                                                  |
|    Outline chapter 2  —   |                                                  |
+---------------------------+--------------------------------------------------+
```

| Topic | Rule |
| --- | --- |
| Rows | Grouped under milestones by due date; **No milestone** last |
| Marks | Today line, tinted weekends, amber edge when due soon, red when overdue, faded when done, a line for the project's end date |
| Moving around | Arrows, **Today**, and dragging empty space. **All** is left off phones |
| Dragging bars | Move, or pull either end; snaps to whole days; **Escape** cancels; **Undo** after. Not for done tasks or archived projects |
| Dragging tasks | A handle beside the name moves a task to a milestone or to **No milestone**, with **Undo** |
| Without a mouse | Bars are buttons that open the task, where dates and milestone can be changed. Dragging is never the only way |
| Month | Tsumugi's existing calendar, limited to the project; it opens on the next deadline and lists **Next up** |
| Key | A button explains every symbol |

**Prerequisites.** In the task panel, pick tasks of the same project that come first, up to 50. A task cannot need itself, and choices that would make a loop are not offered. Each pick is a chip that opens that task, with a way back. Lists show **Waiting on 2**. They inform and never block. A deleted prerequisite is hidden but remembered, so restoring it restores the link. Moving a task to another project clears them; the next copy of a repeating task starts without them.

**Progress updates.** A dated line added to a task, up to 1,000 characters and 100 per task, newest first.

**Links.** A task's **Link** accepts `http` and `https` only. Addresses typed in notes, task notes, and updates become links that open in a new tab.

## 11. Data and API for Part B

| Change | Detail |
| --- | --- |
| `Task.start` | Date or empty; `start ≤ due` |
| `Task.prerequisiteIds` | List; checked for project, loops, and count on the server |
| `Task.updates` | List of `{ id, body, at }` |
| `Task.link` | Web address or empty |
| `POST` and `PATCH /tasks` | Accept `start`, `prerequisiteIds`, `link` |
| `POST /tasks/:id/updates`, `DELETE /tasks/:id/updates/:updateId` | Add and remove an update |
| `GET /projects/:id/tasks.csv` | Export with spreadsheet formulas made harmless |
| Snapshot | Tasks carry the new fields. They are additions, which the mobile app ignores until Phase 6 |

## 12. How the code is brought over

Resync is TypeScript with MUI; Tsumugi is JavaScript with its own styles. Tsumugi gains **no** MUI, Day.js, TypeScript, or Postgres.

| From Resync | In Tsumugi |
| --- | --- |
| `src/lib/gantt.ts`, `calendar.ts`, `milestones.ts`, `links.ts` and their tests (date and layout math) | Rewritten in JavaScript under `client/src/pages/workspace/data/`, using Tsumugi's date helpers; tests ported |
| `shared/prerequisites.ts` (loop and trash rules) | `Server/src/lib/prerequisites.js`, used by the task service; the form asks the same function |
| `components/gantt/useBarDrag`, `useRowDrag`, `usePan` (pointer handling) | Ported hooks |
| `GanttChart`, `GanttBar`, `MilestoneRow`, `NameCell` | New components styled with Tsumugi's color variables and Fredoka |
| `MonthCalendar` | Not ported: Tsumugi's `CalendarView` gains **Next up** and the opening date |
| Field names | `startDate` → `start`, `deadline` → `due`; In progress → **Doing**; Blocked → the **Blocked** flag |

Nothing else is copied: no member list, seed data, backups, or addresses.

---

## 13. Phases

Part A comes first: it must be finished before deployment. Each phase ends with tests passing, a browser check at phone and desktop widths, updated docs, and a commit only when you ask.

| Phase | Work | Done when | Size (all ✅ built 2026-11-29) |
| --- | --- | --- | --- |
| 1 | Notes on the server: model, routes, limits, sign-up switch, trimming of old records, migration script, removal of upload code | No route accepts a file; another account cannot read a note; stale saves are refused; the migration's report matches the data | Medium |
| 2 | Notes on the web: page, editor with autosave, project tab, Quick add, search, demo, Help page | A note can be written, tied to a project, untied, deleted, and restored; nothing in the app mentions uploading | Medium |
| 3 | New task fields: start, prerequisites, updates, link, clickable addresses | The rules in section 10 hold in server tests; the task panel edits all four | Medium |
| 4 | Gantt chart, dragging, Chart / Month / Both, Next up, Key | Every dated task appears in chart and month; dragging saves with Undo; all of it also works by keyboard | **Large** |
| 5 | Home week strip, end-date warnings, CSV export, add to home screen | Each works on sample data and on a real account | Small |
| 6 | Mobile app: Notes instead of Library, new task fields, month with Next up; then the server drops `files: []` | The app's tests and the live-server test pass with no file code left | Medium |

A chart on the phone app is a later step, to be planned after Phase 6.

Deployment ([PLAN-C-01](PLAN-C-01.md)) can follow Phase 2 if you want the site online sooner.

## 14. Effect on other documents

Updated on 2026-11-29 with the build.

| Document | Change |
| --- | --- |
| [PLAN-C-01](PLAN-C-01.md) C1-04 (file storage account) | Closed: no longer needed |
| [PLAN-B-10](plan/backend/PLAN-B-10.md) files, [PLAN-B-11](plan/backend/PLAN-B-11.md) documents | Marked replaced by this plan |
| PLAN-B-00, 03, 07, 08, 12, 13, 14, 16, 17, 19 | Remove files and storage; add notes, the new task fields, and the limits |
| [PLAN-A-04G](plan/frontend/PLAN-A-04G.md) Library, [PLAN-A-04I](plan/frontend/PLAN-A-04I.md) documents | Marked replaced |
| PLAN-A-04C, 04D, 04F, 04J, 04L | Project tabs, chart and month, coverage, Quick add |
| [PLAN-D-01](PLAN-D-01.md) and `docs/samples/` | New shapes for the mobile app |
| User guide, legal drafts, README, CODEMAP, CONTEXT | Say notes, not files |

## 15. Risks

| Risk | Handling |
| --- | --- |
| Autosave sends many writes | Save after a pause and only when the text changed. Only sign-in and account routes are rate limited today, so Phase 1 adds a limit for note saves |
| Writing lost while offline or on a conflict | The editor keeps the text and offers **Retry** or a choice; it asks before leaving unsaved text |
| The migration loses something | Report-only by default, export first, old data kept until `--drop-old` |
| The chart is a large piece of work | It is its own phase, after the features that do not depend on it |
| The mobile app breaks on the new data | Its parser accepts missing file lists, and `files: []` stays until the app is updated. Its live-server test creates a document, so it changes in Phase 6 |

## 16. Not in this plan

Image or file uploads of any kind, sharing notes, rich-text editing, offline editing, notifications, team accounts, and deployment itself.

---

## 17. Implementation status

**All six phases are built (2026-11-29).**

| Phase | Result |
| --- | --- |
| 1 Notes on the server | Notes model and routes, limits, sign-up switch, history and activity trimming, migration script; upload code, `multer`, and `diff` removed |
| 2 Notes on the web | Notes page, editor with autosave and conflict choice, project tab, search, Quick add, demo notes, user guide |
| 3 Task fields | Start date, prerequisites, progress updates, link, clickable addresses |
| 4 Chart and month | Chart with zoom and dragging, List / Chart / Month / Both, Next up, Key |
| 5 Small items | Week strip, end-date warning, CSV export, add to home screen |
| 6 Mobile | Notes replace the Library; new task fields; month with Next up |

**Different from the plan**

| Plan said | Built |
| --- | --- |
| `GET /notes` takes a cursor | It returns every note without bodies (at most 500), so no cursor |
| Export the account before migrating | The script writes its own backup before every writing step |
| Keep `files: []` until the mobile update | Removed, since the mobile app was updated in the same pass |
| 5,000-character task notes | Applies to new text; longer notes saved earlier stay until edited |
| Full account about 13 MB | Added the 10 MB account cap and the 10,000-link limit (section 6) |
| Next up beside the month | Beside it on screens 1500 px and wider, below it otherwise |

**Verified**

- Server: 61 tests and the all-routes authorization test; lint has no errors (2 older warnings).
- Web: 15 logic tests, lint, and build. Demo and signed-in flows were checked in a browser at desktop and phone widths: chart and milestone dragging with Undo, prerequisites, updates, links, autosave, conflict, move, delete and Undo, CSV, storage figures. The link limit was added after that check; it is covered by a server test.
- Mobile: analyzer clean, 271 tests plus the 2 live-server tests run against the new server, debug APK builds.
- Local data on this computer: `--apply` was run (12 notes created). `--drop-old` was not.

**Not verified or not built**

- No check on a phone or emulator, no screen-reader pass, no release build.
- The mobile app has no bar chart. It copies links rather than opening them, signed-in note search covers titles, excerpts, and tags only, and the old reader's outline, progress, and text size were not carried to notes.
- The landing page still shows the older story with revisions and deliverables.
