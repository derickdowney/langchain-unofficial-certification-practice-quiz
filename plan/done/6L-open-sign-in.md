# 6L: Show "Sign in" to everyone

**Needs:** 6I, 6K
**Implements:** plan/spec/sign-in.md, plan/spec/history.md, plan/spec/design.md
**Who:** agent; the owner tries it on the live site first
**Status:** ready

## Goal
Visitors find the way to sign in. Everything behind it has been live for a while by then, so this change is small.

## Good to know
- **`/api/sign-in` needs a plain `<a>`,** not React Router's `<Link>`.
- **The row below "Start quiz"** is only there with a finished quiz or an account (6D). With this task, everybody has it. `SetupRoute.tsx` decides what it has for the account (`accountControl`).
- **`frontend/src/app/keys.test.tsx`** checks that the start page has no new keys.
- **A first visit should stay as simple as it is.** So the link is small, and nothing explains it there.
- **The About page says what an account keeps,** below "If you sign in" (6K). It doesn't say where to sign in.

## Decisions
The owner agreed on 2026-12-29 to the place, and to opening sign-in only at the end. On 2026-12-31, they decided to open it before 6O and 6P.

- **On the start page, "Sign in" is in the row below "Start quiz",** after "Your history" and "Your progress", where "Sign out" is for a signed-in visitor. On a first visit it's there alone.
- **On the history page, the note says why:** "Kept in this browser only. Safari deletes it after about a week without a visit. Sign in to keep it in an account."
- **No page asks anybody to sign in,** and there's no dialog about it.
- **The links are there while the API is down too.** The page can't know that beforehand. The browser then shows its own error, and the Back button leads back.

## Steps
1. **Owner, before anything is built:** on the live site, signed in by hand through `/api/sign-in`, for some days: quizzes on the phone and the laptop, signing out and in again, and clearing the history. What is wrong gets fixed first.
2. The two links, in the slice `sign_in`.
3. Unit tests: signed in and out, with and without a history. The session has ended by itself: "Sign in" is back.
4. End-to-end test: a new visitor takes a quiz, goes from the history page to signing in, moves the quiz into the account, and finds it on a second device.
5. Look at the start page and the history page in both themes, at 320, 390 and 720 px, and compare them with the pictures that the owner chose from.
6. Remove "Not built yet" and "phase 6" from the spec (`README.md`, `sign-in.md`, `history.md`, `architecture.md`, `bank-loading.md`, `observability.md`) and from the root `CLAUDE.md`.

## Out of scope
- Any other reason to sign in, such as the study coach

## Done when
- `make check` and `make e2e` pass, and so do `make e2e browser=webkit` and `make e2e browser=firefox`.
- `grep -rn "Not built yet" plan/spec` finds nothing about sign-in or accounts.
- After the push, somebody who has never seen the site signs in on their own phone, without help. The owner asks a friend.
- The owner knows where to look a week later: Neon's *Usage* for the database hours (`architecture.md`, "Database hours"), and WorkOS's billing page, which must still expect $0.

## Outcome
- **Live before 6O and 6P,** because both are safety nets, and signing in works without them. The risk that 6O is about was there before, because anybody could open `/api/sign-in`. 6O comes next, and then 6P.
- **The owner's trial took one day.** On the live site, quizzes on the phone and the laptop, signing out and in again, clearing the history and deleting an account all worked.
- **The row below "Start quiz" is always there now,** as soon as the history has been read.
- **On the smallest phone, 320 × 568 px, the footer no longer fits with a font as wide as GitHub's:** it's 28 px too low. With a Mac's font there's room to spare. So the test in `phone.spec.ts` now asks for the last row of the page, and not for the footer.
- **Two browser tests go through the links:** a sign-in that fails, and quizzes that move into an account. The others open `/api/sign-in` themselves, because on a first visit the disclaimer covers the link.
- **One browser test failed once,** in a run of everything: "a quiz goes on on another device" (6M) waited for a choice that was answered already. It never came back in 380 repeats, and its recording was lost. In a stress test, two devices took turns 230 times in 115 quizzes, with slow requests and 3,155 key presses, and the site made no mistake. The test read the page right after a key press, so it now waits for the next question. If it fails again, look for the fault in the site.
- **Not known: what WorkOS's page says to an address without an account.** In Playwright's Chromium, it only loaded itself again without a word, perhaps because it took it for a robot. If people see the same, the page needs a clearer "Don't have an account? Sign up". The owner can change that text at WorkOS, in the preview under *Branding*.
- **Left for the owner, after the release:** a friend who has never seen the site signs in on their own phone, without help. A week later, a look at Neon's *Usage*, and at WorkOS's billing page, which must still expect $0.
