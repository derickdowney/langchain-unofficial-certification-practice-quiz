# 6N: Keep each account's quizzes apart in the browser

**Needs:** 6D
**Implements:** plan/spec/history.md, plan/spec/sign-in.md
**Who:** agent
**Status:** ready

## Goal
A signed-in user's quizzes are in a database of their own in this browser, which signing out deletes. So two people at one computer never see each other's quizzes. It also prepares 6G, which fills that database from the server.

## Good to know
- **`withDatabase(action)` in `frontend/src/shared/database.ts`** is the only place that opens IndexedDB. Three files call it: `shared/question_bank/store.ts`, `shared/attempts/store.ts` and `features/take_quiz/store.ts`.
- **The hooks around them** are in `shared/attempts/useAttempts.ts` and `features/take_quiz/useSavedQuiz.ts`, with the query keys `["attempts"]`, `["attempts", id]` and `["quiz", mode]`. `TakeQuizPage` also calls `saveAttempt` directly.
- **`deleteDB` of `idb` waits** while another tab has the database open. `withDatabase` closes it after each action, so that's a moment at most.
- **`useAccount()` reads a React context,** `AccountContext`, which `AccountProvider` fills. So a test gives a hook its account with `<AccountContext value={…}>`, and without that, nobody is signed in.
- **Right after signing in, it's `undefined`.** The hooks have to wait then, or the start page would show the browser's own quizzes for a moment.
- **After signing out, the page keeps its account on purpose** until the browser has left it (`SignOut.tsx`). Only the other tabs learn of it, from `localStorage`. The place to delete the database is there, before `location.assign`.
- **After a rollback,** older code only knows the database `langchain-quiz`. So that one must stay as it is.

## Decisions
- **The name is `langchain-quiz` for the browser's own database,** as today, and `langchain-quiz <account ID>` for an account's. Both have the same version and the same stores. The question bank is only in the first one.
- **`withDatabase(owner, action)`,** with the account's ID or `null`. The owner comes first in every function of the stores, and second in the query keys, as in `["attempts", owner]`. TypeScript then finds every place that forgets it.
- **The hooks get the owner from `useAccount()`,** so most pages don't change.
- **The page of a quiz keeps the owner that it was opened with,** also for its results. Otherwise somebody who starts a quiz before `/api/me` has answered would be thrown back to the start page. That quiz stays with the browser's own, and 6I offers to move it.
- **Signing out deletes the account's database** once the server has answered, and before the page goes to WorkOS.
- **A session that has ended by itself deletes nothing.** The visitor sees the browser's own quizzes again. The account's database waits for the next sign-in, because it may hold answers that the server doesn't have yet (6G).
- **The theme, the disclaimer and the minigame's best score** belong to the browser, as before.

## Steps
1. `withDatabase(owner, action)` and `deleteAccountDatabase(owner)` in `frontend/src/shared/database.ts`.
2. The owner in the three stores, the hooks and `TakeQuizPage`.
3. Signing out (6D) deletes the database.
4. Unit tests:
   - quizzes and history of two accounts and of the browser don't mix, in the stores and in the hooks
   - signing in and out while a page is open shows the right ones at once
   - the account becomes known, or its session ends, in the middle of a quiz: the quiz goes on, and is saved where it began
   - signing out deletes one database, and leaves the others
   - the session ends by itself, and the same user signs in again: everything is still there
   - the bank is downloaded once, however many accounts there are
5. End-to-end tests in `frontend/e2e/account.spec.ts`: a visitor with a history signs in and doesn't see it. They take a quiz, and it's in their history. After signing out, the first history is back.
6. In `frontend/CLAUDE.md`, "Data": every function of a store takes the owner first.

## Out of scope
- Anything on the server: until 6G, an account's quizzes are only in this browser.
- Moving the browser's quizzes into the account (6I)

## Done when
- `make check` and `make e2e` pass.
- Without an account, everything works as before with the quizzes that a browser already has: open the live site's database in the old version, then the new one, in the same browser profile. A test with a database made by the old code does the same.

## Outcome
- **No page has to wait for the account.** Right after signing in, `AccountProvider` shows "Signing you in…" (`SigningIn.tsx`) in place of every page until the server has answered. So `useAccount()` is never `undefined` any more. In 6D, these words were in the row below "Start quiz".
- **`useOwner()`** gives the hooks the owner. `TakeQuizPage` keeps the one that it was opened with in an `AccountContext` of its own.
- **After signing out, a page can't open the account's database again** (`closeAccountDatabase`). A late step would have made a new one before the next page was there.
- **Signing out waits for the deletion, two seconds at most.** If another tab is using the database, Safari forgets the deletion when the page goes. Chromium and Firefox carry it out later.
- **If the Back button brings back a page that has signed out, it loads itself again.** Only a unit test shows this: in a trial, Chrome didn't keep that page.
- **When the account changes while the start page is open,** the settings stay as they were chosen (`placeholderData`).
- **Tried with the live site's version,** then this one, then the old one again, in one profile: the history, the unfinished quiz and the progress were there each time, in Chromium, Firefox and WebKit.
- **`useSavedQuiz.test.tsx` failed now and then,** already before this task, because it looked too early. That's fixed.
- **Found on the way:** the live site refuses requests when more than about ten come at once (4N).
