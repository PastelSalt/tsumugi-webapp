# PLAN-D-02 — Connecting the Mobile App to the Live Server

**Status:** Phases 1 and 2 and the build part of phase 3 are built (2026-11-30); see [section 9](#9-implementation-status) · **Written:** 2026-11-30 · **Series:** PLAN-D is the mobile-app series.
**Builds on:** [PLAN-D-01](PLAN-D-01.md) (API contract, section 23 for notes) and [DEPLOY.md](DEPLOY.md) (the live setup).
**Mobile code reviewed:** `../tsumugi-mobile` at commit `deae73f`.

**Goal.** A release build of the Android app signs in to the live server, works against the same data as the website, and behaves well on a real phone and a slow or sleeping connection. The demo stays offline and unchanged.

---

## 1. Summary

The app already speaks the server's API: the same sign-in, cookie, workspace snapshot, tasks, and notes pass its tests against a local server. Connecting it to the live one is mostly **where it points** and **how it copes with a free server**.

| Area | State | Work |
| --- | --- | --- |
| Server API over HTTPS | Live, answers through the website's address | Small checks (phase 0) |
| Sign-in without a browser | Works: the app sends no `Origin` header, which the server allows, and keeps the session cookie itself | None |
| Android permissions | Release asks for `INTERNET` only and refuses plain http | None |
| Server address in the app | Defaults to `http://10.0.2.2:3001` (the emulator's view of this computer), also in release builds | Phase 1 |
| Sleeping server | **Breaks the app**, see section 3 | Phase 2 |
| Release signing | Signed with debug keys | Phase 3 |
| Phone testing of signed-in mode | Never done | Phase 4 |

## 2. Decisions

**The owner accepted the recommended answers on 2026-11-30**, with working connections first and refinement of what people see later.

| No. | Question | Recommended | Why |
| --- | --- | --- | --- |
| 1 | Which address goes into the app? | The **website's**: `https://tsumugi-webapp.vercel.app/api/v1` | An address inside an installed app cannot be changed. If the Render service is recreated or moved, only `vercel.json` changes and installed apps keep working. Web and phone also share one route, so one `TRUST_PROXY` value fits both |
| 2 | Who gets the app first? | Only your own phone, then a few testers by sharing the APK | No store account or published legal pages needed yet |
| 3 | Pay for an always-on server? | Not yet: stay free and show that the server is waking | Revisit if the wait bothers testers |
| 4 | Buy a domain before sharing widely? | Yes, before people outside your testers install it | A domain you own is the only address you fully control ([PLAN-C-01](PLAN-C-01.md) C1-02) |

**The trade-off in call 1.** The app then depends on Vercel as well as Render, with one extra hop, and Vercel's free plan is for non-commercial use ([fair use](https://vercel.com/docs/limits/fair-use-guidelines)). Vercel waits up to 120 seconds for a forwarded request ([limits](https://vercel.com/docs/limits)), longer than the server takes to wake. Pointing straight at `tsumugi-moekoworks-api-mnlt.onrender.com` is the alternative. If you accept the recommendation, the mobile line in [DEPLOY.md](DEPLOY.md) changes to the website's address.

## 3. The main risk: a sleeping server

Render's free server sleeps after 15 idle minutes and takes about a minute to wake ([free tier](https://render.com/docs/free)). The app waits **30 seconds** for an answer. From reading the code:

| Situation | What happens today | What should happen |
| --- | --- | --- |
| Opening the app with a saved session | The check times out; the person lands on **Welcome** as if signed out, with no message | Stay signed in, say **Waking the server…**, offer **Retry** and the demo |
| Opening it with no network | The same | Say there is no connection; keep the session |
| First sign-in of the day | May fail with "check that the server is running" | Wait long enough, and say why it is slow |
| A change sent while the server wakes | An error appears and the change vanishes from the screen, but the server may still save it | Say it is not confirmed; reload before the person adds it again |
| Quick add or New project, tried again after that | A duplicate is possible: creating is not repeat-safe (PLAN-D-01, D-01-D) | Never retry a create automatically; reload first |
| A note save whose reply is lost, followed by more typing | A **conflict** with the person's own earlier text | Recognize text the app itself sent and continue from it |
| The server sends something an old app cannot read | At launch the check fails silently and the person is left on Welcome | Show an "update the app" message and offer the demo |

## 4. Phases

Each phase ends with `flutter analyze` and the tests passing, docs updated, and a commit only when you ask.

### Phase 0 — Server checks (website repo, before sharing the app)

| Task | Who |
| --- | --- |
| Create your account on the live site | You |
| Check the caller address and set `TRUST_PROXY` ([DEPLOY.md](DEPLOY.md) section 4), through the website's address and, for comparison, the Render address. Wrong values can make all visitors share one sign-in limit | Me |
| Give the server a database user limited to the `tsumugi` database | You, then I check |
| Decide whether sign-up stays open; the app shows the server's message when it is closed | You |

**Done when:** an account created on the website has a correct caller address, and `/api/v1/health` opens in the phone's browser.

### Phase 1 — Point the release build at the live server (small)

- In `lib/core/net/api_client.dart`, release builds default to the live address; debug builds keep the local one. `--dart-define=API_BASE=…` still overrides both.
- Extend `test/privacy_test.dart`: the release default is `https`.
- Remove the unused `upload()` method; the server takes no files.
- Update the sign-in error text, which tells people to check that the server is running.

**Done when:** `flutter build apk --release` signs in to the live server with no extra flags, and tests and the demo use no network.

### Phase 2 — Cope with a slow, sleeping, or absent server (medium)

- A longer wait (about 90 seconds) for the launch check, sign-in, and sign-up, with a message after about 5 seconds. Later requests get the same allowance after a long pause.
- A launch state of its own for "saved session, server not reachable yet", with Retry, Sign out, and the demo. Only a real `401` signs the person out.
- Reads may retry once. Creates never retry by themselves.
- Note saving: remember the last text sent; if a conflict returns exactly that text, take its revision and carry on.
- Catch unreadable responses and show the update message.
- Tests with the fake server for each row in section 3.

**Done when:** each row in section 3 behaves as its last column says.

### Phase 3 — Signing and versions (small)

- **You** create the release keystore and its passwords, keep a backup outside the repository, and never paste them in chat. `android/.gitignore` already excludes them.
- The build reads `key.properties` when present and falls back to debug signing otherwise.
- Raise `version` in `pubspec.yaml` for every build you share.

**Done when:** two successive builds install over each other without uninstalling. A phone that has a debug-signed build needs one uninstall first.

### Phase 4 — On a real phone (needs you)

| Check | Expect |
| --- | --- |
| Fresh install: create an account or sign in | The workspace matches the website |
| Task: add, finish, Undo, dates, prerequisite, update, link | Each appears on the website after a reload |
| Note: write, close the app mid-sentence, edit on both devices | Text is kept; the conflict choice appears only for a real conflict |
| Wait 20 minutes, then open | The waking message, then the workspace |
| Airplane mode: open, then reconnect and Retry | Still signed in |
| Airplane mode: the demo | Works completely |
| Force-stop and reopen; sign out and reopen | Stays signed in; stays signed out |
| Day boundary and "today" | Follows your time zone |
| TalkBack through sign-in, Notes, and a task | Every control is announced |

Phone checks use your own account. The automated live test creates throwaway accounts, so it keeps running against a **local** server only.

### Phase 5 — Sharing

Testers install the APK directly. Google Play is a later step ([PLAN-C-01](PLAN-C-01.md) C1-29) and needs a developer account, published legal pages (C1-14), and a way to delete an account from inside the app, which the app does not have yet.

## 5. Keeping installed apps working

The website updates itself on every push; installed apps do not.

1. Change the API by **adding** only: new fields and routes. Do not rename, remove, or change the meaning of existing ones.
2. The app ignores fields and values it does not know.
3. If a breaking change is unavoidable, first ship a server answer that tells old apps to update.
4. Before deploying a server change, run the mobile live test against it locally.

## 6. Limits accepted for now

| Limit | Effect |
| --- | --- |
| No offline copy or queued changes | Signed in, the app needs a connection; the demo does not |
| The whole workspace reloads after most changes | Small today; more mobile data as a workspace grows |
| No password recovery | A forgotten password cannot be reset |
| Free hosting shares 750 hours with your other Render service | Both stop until the next month if the hours run out |
| No error reporting | Problems come to light only when someone tells you |

## 7. Order and effort

| Phase | Needs you | Size |
| --- | --- | --- |
| 0 Server checks | Account, database user | Small |
| 1 Point at the server | Calls 1 and 2 | Small |
| 2 Slow and absent server | Nothing | Medium |
| 3 Signing | Keystore | Small |
| 4 Phone checks | 🟡 On a Galaxy A05s (Android 15), 2026-11-30: installed, opens, demo Home and Notes, a note, and the sign-in screen, with no app errors. Signed-in checks wait for an account |
| 5 Sharing | Testers | Small |

Phases 1 and 2 can be built now, before phase 0 finishes. Phase 0 must finish before anyone else gets the app.

## 8. Not in this plan

Offline editing, notifications ([PLAN-C-01](PLAN-C-01.md) C1-28), a bar chart on the phone, iOS, and store release.

## 9. Implementation status

| Phase | State |
| --- | --- |
| 0 Server checks | Not done: needs an account on the live site |
| 1 Point at the live server | ✅ Release builds use `https://tsumugi-webapp.vercel.app/api/v1`; debug builds the local server |
| 2 Slow or absent server | ✅ Every row of section 3 is handled, with plain wording to refine later |
| 3 Signing and versions | 🟡 The build uses `android/key.properties` when present; version is 1.1.0 (2). The keystore is yours to create |
| 4 Phone checks | Not done |
| 5 Sharing | Not started |

**Different from the plan:** every request now waits up to 100 seconds, not only those after a pause. The waking message appears after 5 seconds on any slow request.

**Verified:** analyzer clean; 284 tests pass (new ones cover retries, unconfirmed changes, the launch check, the demo chosen while waiting, the waking message, and lost note saves). The full live test passed against a local server. A new read-only check passed against the **live** server, which was asleep and took about 22 seconds to answer. The release APK builds, contains the live address only, and asks for the internet permission. **Not verified:** signing in to the live server with a real account, the waiting and offline states on the phone, and TalkBack.

The website's note autosave has the same lost-reply weakness the app had. Browsers wait long enough that it is less likely; it is not changed here.
