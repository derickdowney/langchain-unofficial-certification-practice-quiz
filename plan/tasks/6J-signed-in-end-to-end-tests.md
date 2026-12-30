# 6J: Sign in within the end-to-end tests

**Needs:** 6C, 3H
**Implements:** plan/spec/sign-in.md
**Who:** agent
**Status:** ready

## Goal
A test in `make e2e` can sign in with one line, through WorkOS's emulator and the real SDK. It comes before the first page that knows about users (6D), so that every later task of phase 6 can bring its own end-to-end tests.

## Good to know
Tried in December 2026 with `@workos/emulate` 0.25.0, in Chromium, Firefox and WebKit:
- **`GET /health`** answers once the emulator is up.
- **It only signs in a user that exists.** Create one with `POST /user_management/users`, the header `Authorization: Bearer sk_test_default` and `{"email": …, "email_verified": true}`. The answer is 201.
- **Its page** has the field `input[name="email"]` and the button "Continue". Then it leads back to the callback. The same email is the same user.
- **Failures on request:** `POST /_emulate/hooks` with `{"method", "path", "status", "count"}`. The next `count` requests to that path get that status.
- **The app on `http://127.0.0.1:4173` and the emulator on `http://localhost:8002` are two different sites** for a browser, as in reality. Signing in and out worked that way in all three.
- **It keeps its data in memory,** and all tests of a run share it. In `frontend/` it reads `workos-emulate.config.yaml` by itself, so `you@example.com` is there too.
- **`make dev-workos`** (6B) has its command, and `EMULATOR` in the `Makefile` the five values for the API.

## Decisions
- **The emulator is a third server in `frontend/playwright.config.ts`,** on port 8002, next to the API (8001) and the app (4173). So it can run at the same time as `make dev-workos`, and CI needs nothing new.
- **The API's `WORKOS_*` values are in that file too,** as the empty Honeycomb values are: they win over `backend/.env`, so no test ever talks to the real WorkOS. The cookie password there is made up and public.
- **A user for each test:** `signIn(page)` makes up an email, creates the user and signs in through the page. It gives the email back. With an email as its second argument, it signs in that user again: two browser contexts with one email are one person with two devices.
- **Every test about users goes in `frontend/e2e/account.spec.ts`.**

## Steps
1. Add the server and the values to `frontend/playwright.config.ts`.
2. `signIn(page, email?)` in `frontend/e2e/helpers.ts`.
3. The first tests in `frontend/e2e/account.spec.ts`:
   - after signing in, the visitor is on the start page, with `sign-in=done` in its address, and `/api/me` has their email
   - after a reload they're still signed in, also after `/api/sign-out` has failed
   - after signing out, `/api/me` has no user, and the start page is there
   - a callback that nobody started ends at `/?sign-in=failed`, without a session
   - while WorkOS answers 503 (with a hook), a new sign-in ends at `/?sign-in=failed`
   - two contexts with the same email are the same user, and signing out in one leaves the other signed in
4. In `frontend/e2e/CLAUDE.md`, describe `signIn`, the hooks and the new port.

## Out of scope
- Tests of what the later tasks build: each brings its own (6D to 6M)
- Signing in on the live site (7E)

## Done when
- `make check` and `make e2e` pass, and so do `make e2e browser=webkit` and `make e2e browser=firefox`.
- `make e2e` also passes without a connection to the internet, apart from the download of the browser. `lsof -nP -iTCP:8002` shows nothing afterwards.
- `backend/.env` with Staging's values changes nothing: the emulator's log has the sign-ins of the run.
