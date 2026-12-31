# 6G: Save a signed-in user's quizzes to their account, and load them

**Needs:** 6F, 6N, 5G, 5I, 5AC
**Implements:** plan/spec/history.md, plan/spec/sign-in.md
**Who:** agent; the owner looks at the result
**Status:** ready

## Goal
Each answer of a signed-in user goes to their account, and the history, the progress, the missed questions and the gold stars come from there, on every device. Nobody waits for the server: the browser still runs, grades and saves the quiz itself.

## Good to know
- **How it works as a whole** is in history.md, "In an account".
- **Every step in a quiz goes through `useSavedQuiz`** (`start`, `take`, `remove`), and `changeQuiz` in `store.ts` next to it writes it in one transaction. `toAttempt` in `logic.ts` makes the JSON. "See results" calls `saveAttempt`.
- **`fetch` with `keepalive: true` also arrives when the tab closes,** but it fails at once above 64 KB. A finished exam of 239 questions has 27 KB.
- **TanStack Query asks again** when the visitor comes back to the tab or goes online, unless `refetchOnWindowFocus` and `refetchOnReconnect` are off. The owner wants no such requests.
- **React's StrictMode runs effects twice** in development. So load with a query that runs once for each page load, as `useQuestionBank` does, not with an effect.
- **`/api/me` has confirmed the user** once the query in `AccountProvider` (`frontend/src/shared/account/`) has data. Until then, `useAccount()` gives the remembered one.
- **`useOwner()` says whose database a page uses** (6N). In a quiz, it's the one that the page was opened with (`TakeQuizPage`), so it can differ from who is signed in now. Then nothing is sent: a quiz of the browser's own (`null`) belongs to no account.
- **`SignOut.tsx` deletes the account's database** with `deleteAccountDatabase`, so send before that. From then on, this page can't open it any more, and a late answer from the server can't bring it back. The page waits up to two seconds for the deletion, because Safari forgets one that still has to wait for another tab.
- **The row below "Start quiz" waits for `useAttempts`** (`ConfigureQuizPage.tsx`), so that "Sign out" doesn't jump when the links appear. With a history that loads for seconds, or not at all, "Sign out" must be there all the same.
- **`readAttempt` gives `null`** if one of the quiz's questions isn't in the store `revisions`.
- **A quiz comes back just as it was sent** (6F), but Postgres sorts the keys of `settings`. So don't compare two attempts as JSON text.
- **`describeAttempt`, the progress, the missed questions and the stars** need no revisions, only the attempts and the bank.

## Decisions
- **Version 5 of the database adds two stores** (4 was used on a branch): `unsent`, by quiz ID, and `loaded`, which says that the account's quizzes have been here once.
- **A note in `unsent`** is `{ attempt, isNew }` for a quiz with something new, or `{ deleted: true }`. It's written in the same transaction as the step. A quiz that was never sent needs no `deleted`: its note just goes.
- **`finished_at` is in the note from the last answer on,** so the time is right even if it's sent a day later.
- **`send()` in `frontend/src/shared/account/` sends all notes,** one request after the other: a new quiz whole, otherwise all of its answers, and on a 404 the whole quiz. A note goes once it's sent, unless a newer step has changed it in the meantime.
- **What comes back decides:** 5xx, 408, 429 or no answer: the note stays. 401: the session has ended, and the note stays for the next sign-in. Any other 4xx: the note goes, and `quiz.refused` is recorded with the status, because trying again would never help.
- **It's sent after each step and when the site is opened,** and never by a timer or on a return to the tab.
- **Loading comes after sending,** once for each page load, when `/api/me` has confirmed the user. If something couldn't be sent, it waits for the next page load. The account's finished quizzes then replace the store `attempts`, except ones with a note, and ones that this page has finished since the request began.
- **Until `loaded` is set, `useAttempts` gives `undefined`.** The history and the progress then say "Loading your history…", and if it fails, "Your history couldn't be loaded." with a button "Try again". The start page waits for nothing.
- **A question that isn't in `revisions`** comes from the bank if its `revision_id` is there, and otherwise from `GET /api/question-revisions`, at most 100 at once. Then it's saved.
- **"Clear history"** sends, deletes on the server, and then here. **"Sign out"** sends first too. If a step of either fails, nothing is deleted, and the page says so.
- **The history page says** "Kept in your account, name@example.com."

## Steps
1. The stores, the notes and `send()`, with tests on a fake `fetch`.
2. The load, `useAttempts` and `useAttempt`.
3. "Clear history", "Sign out" and the note on the history page.
4. Unit tests: each answer of the server above, two quick answers, a quiz started offline, a load during a quiz, a second tab, and a quiz from the server without `choice_order`.
5. End-to-end tests, with two contexts for two devices:
   - a quiz on one is in the history of the other, with the same results, also after one of its questions was changed in the bank
   - the API is down for three answers, then the site is opened again: the account has all of them
   - clearing on one device: the other one is empty after its next load. ✕, or a new quiz in place of an unfinished one, deletes that one in the account
   - signing out: nothing of the account is left in IndexedDB or `localStorage`
6. Update `frontend/CLAUDE.md`: what a new kind of step has to write. Add `quiz.refused` to observability.md.

## Out of scope
- Going on with a quiz on another device (6M). Until then, unfinished ones are saved, but not loaded.
- The browser's own quizzes (6I)

## Done when
- `make check` and `make e2e` pass, and so do `make e2e browser=webkit` and `make e2e browser=firefox`.
- Without an account, the page sends no request that it didn't send before: compare the network panel of a whole quiz.
- With every request to `/api/attempts` held back for 5 seconds (`page.route` in Playwright), a signed-in user's quiz goes from question to question as fast as without an account.
- The owner has seen the history page in both states.

## Outcome
Done in December 2026. What differs from the plan:
- **Each request says whose quizzes it's about** (the header `X-User-Id`), and the server refuses it if somebody else is signed in by then. A page learns of a sign-in in another tab only a moment later, so a quiz could have gone to the wrong account.
- **What was taken in an account since 6N was only in the browser,** and the first load would have deleted it. So the upgrade to version 5 of the database writes a note for each of these quizzes. Tried in all three browsers with the app from before.
- **A deleted quiz always gets a note,** even if it seems that it was never sent: its first request may be on its way.
- **`useAttempts` gives a state:** `loading`, `error` or `ready`. If the load failed, the start page leads to the history all the same, because "Try again" is there.
- **A quiz ends with its last answer** for everybody now, and no longer with "See results".
- **Accepted:** a quiz with an answer to every question counts as finished in the account. If the visitor deletes it with ✕ instead of clicking "See results", it's in the history after the next load.
- **Measured:** ten questions take 0.7 seconds with the keys, with an account and without one, also if every request about the account takes 5 seconds. Without an account, the page sends the same 24 requests as before.
- **Planted mistakes:** the tests missed 15 of 74 at first. They notice all of them now, and three pieces of code that weren't needed are gone.
