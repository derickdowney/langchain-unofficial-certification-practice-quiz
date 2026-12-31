# 6D: Know on the page who is signed in, and sign out

**Needs:** 6C, 6J, 1H
**Implements:** plan/spec/sign-in.md, plan/spec/design.md, plan/spec/observability.md
**Who:** agent; the owner looks at the result
**Status:** ready

## Goal
Every page knows who is signed in, and a signed-in visitor can sign out. The link "Sign in" itself comes last (6L), when an account can do everything that it promises. So this is live at once, but only someone who opens `/api/sign-in` by hand sees it.

## Good to know
- **`/api/sign-in` is a page of the server,** so a link to it is a plain `<a>`. React Router's `<Link>` would look for it among the app's own pages.
- **What 6C's addresses answer:** `/api/me` gives 503 if WorkOS fails, and the visitor is still signed in then. `/api/sign-out` gives 200 and a `url` even if nobody is signed in: `/`.
- **`useQuestionBank` in `frontend/src/shared/question_bank/useQuestionBank.ts` has the pattern:** one query for the browser's copy, one for the server's, each once for a page load (`ONCE`).
- **`apiGet` in `frontend/src/shared/api.ts` has waited for its first caller.** It throws an `ApiError` with the status, or `fetch`'s own `TypeError` if there's no answer. The error's text always says "GET".
- **The row below "Start quiz"** is `<p className="history-links">` in `ConfigureQuizPage.tsx`. It's only there with a finished quiz. `SetupRoute.tsx` passes other slices to that page as props.
- **`recordAction` in `frontend/src/shared/telemetry.ts`** makes every span of a quiz and of the minigame.
- **The visitor's email is personal data:** it's on the page and in `localStorage`, and never in a trace.

## Decisions
- **The place is the row below "Start quiz":** "Your history", "Your progress", "Sign out". The owner chose it from pictures on 2026-12-29, over a line at the top of every page. "Sign out" looks like the links next to it, but it's a button.
- **`useAccount()` in `frontend/src/shared/account/useAccount.ts`** gives `{ id, email }` or `null`. At first that's what `localStorage` has under `account`, and then the answer of `/api/me`, once for each page load. If the request fails, the remembered one stays. `{"user": null}` forgets it.
- **Right after `/?sign-in=done` it gives `undefined`** until `/api/me` has answered, and the row says "Signing you in…". If that request fails, or says that nobody is signed in, the page shows the notice for a failed sign-in.
- **Other tabs follow** through the `storage` event. After signing out, they also load themselves again, so that nothing of the account stays on the screen. So does a page that comes back from the browser's memory with the Back button (`pageshow` with `persisted`), if the account is another one by then.
- **Signing out:** `POST /api/sign-out`, forget the account, then go to the `url` in the answer. If the request fails, nothing changes, and the page says "Signing out didn't work. Please try again."
- **`/?sign-in=failed` shows a notice** above the quiz's settings. The page takes `sign-in` out of the address right away, so that a reload doesn't show it again.
- **`recordAction` adds `app.user.signed_in`** to every span, `true` or `false`. No ID: the browser's traces don't need it.

## Steps
1. `apiSend(method, path, body?)` in `frontend/src/shared/api.ts`, for this and for 6G. `ApiError` names the method.
2. `frontend/src/shared/account/useAccount.ts`, and its tests.
3. The slice `sign_out` with the button, and `sign_in` with the notice. `SetupRoute` passes them to `ConfigureQuizPage`. The row is there with a history or with an account.
4. `app.user.signed_in`, also in observability.md.
5. Unit tests:
   - nobody, then somebody: the remembered one is there at once, and `/api/me` corrects it
   - `/api/me` fails, or there's no network: the remembered one stays, and the quiz works
   - signing out works, and fails
   - signing in and out in another tab, and a page that comes back from the browser's memory
   - right after signing in: "Signing you in…", then the account, or the notice
   - the notice, once
   - no email in the attributes of any span
6. End-to-end tests in `frontend/e2e/account.spec.ts`: signing out from the start page in one of two tabs, and a quiz from start to end with an account while the API is down. `signOut` in that file asks the API itself so far: let it click the button. If that request fails, the visitor is still signed in after a reload.
7. Update design.md, "The history": the row, and the chosen place instead of the proposed line at the top. The study coach has no place yet.

## Out of scope
- The links "Sign in" on the start page and the history page (6L)
- Quizzes in the account (6E to 6M). Until then, a signed-in visitor has the browser's own history.

## Done when
- `make check` and `make e2e` pass, and so do `make e2e browser=webkit` and `make e2e browser=firefox`.
- Without an account, no page looks different: compare the start page with the live one at 390 px.
- Signed in with the emulator, "Sign out" is in the row, in both themes and at 320 px. Tab reaches it, and Enter still starts a quiz.
- The owner has seen it.

## Outcome
- **Done on December 30, 2026.** Tried with the emulator in Chromium, Firefox and WebKit. Without an account, the start page and the About page look the same as on the live site, in pictures compared by a script.
- **One provider around the app knows who is signed in** (`AccountProvider`), and `useAccount()` reads it from there. With a query in the hook, as planned, every later test of a page would ask `/api/me` too. TanStack Query would also read the address again after `sign-in` has left it.
- **The notice only shows if nobody is signed in,** also after `failed`. The Back button can lead through WorkOS's page once more, and then the visitor is signed in all the same.
- **`sign-in` leaves the address without React Router.** To the app that would be a new page, and the disclaimer would open again.
- **Signing out only changes `localStorage`.** The page keeps the account until the browser has left it, so nothing jumps. The button says "Signing out…" for so long, and a second click does nothing: its answer would lead past WorkOS's page.
- **An answer of `/api/me` from before signing out doesn't count.** Otherwise it would sign the visitor in again.
- **Playwright's browsers keep no page in memory.** So this was tried in real Chrome: after signing out in another tab, the Back button brings the page back, and it loads itself again.
- **Nothing that goes to Honeycomb has the email or the ID.** Tried with a made-up key, and every request caught.
