# 6B: Sign in with WorkOS

**Needs:** 6A, 1F
**Implements:** plan/spec/sign-in.md, plan/spec/observability.md
**Who:** agent; the owner signs in once before the push, and once after it
**Status:** ready

## Goal
`/api/sign-in` leads to WorkOS's page, and coming back from there leaves a session cookie in the browser. No page links to it yet (6L), so visitors notice nothing.

## Good to know
Tried in December 2026 with the SDK (`workos` 11.1.1), against the emulator, in Chromium, Firefox and WebKit:
- **The flow:** `client.user_management.get_authorization_url_with_pkce(provider="authkit", redirect_uri=…)` gives `url`, `state` and `code_verifier`. Then `authenticate_with_code(code=…, code_verifier=…)` gives `user`, `access_token` and `refresh_token`. A code works once.
- **The session's ID is only in the access token:** `jwt.decode(token, options={"verify_signature": False})["sid"]`. It comes straight from WorkOS over HTTPS, so its signature needs no check. `jwt` comes with the SDK.
- **`import workos` takes 0.4 seconds** on a Mac, and longer on Lambda. No module that loads at the start may import it, except under `TYPE_CHECKING`. `read_parameters` in `backend/bootstrap/settings.py` does the same with `boto3`.
- **The SDK's defaults are too patient:** 60 seconds and 3 tries, but API Gateway gives up after 30 seconds. So `request_timeout=5` and `max_retries=1`.
- **It sends with `httpx2`,** which `instrument_httpx` doesn't trace. `HTTPX2ClientInstrumentor` in `opentelemetry.instrumentation.httpx` has `instrument_client(client)`, and the SDK takes that `httpx2.Client` as `http_client=`.
- **The callback's address holds the one-time code, and the tracing records whole addresses** (`http.url`, `http.target`).
- **Tried with the real WorkOS (6A):** a code by email and GitHub in both environments, with one user for both ways, and the exchange of the code in Staging. Of production's four values, only the key has been tried. With GitHub, WorkOS also asks for a code by email the first time. While somebody is still signed in at WorkOS, `/api/sign-in` comes back at once, without a page. So use a private window for each trial. An automated browser gets no further than "Continue with email".
- **If the visitor gives up,** WorkOS comes back with `error` instead of `code`, or not at all.
- **FastAPI drops the cookies of the injected `response`** if the route returns a `Response` of its own. So set them on the one that it returns.
- **All three engines keep a `Secure` cookie on `http://localhost` and `http://127.0.0.1`,** also WebKit 27.2. Older Safaris didn't.
- **The import command loads `Settings` too,** and so do CI and `make run-image`, all without these values.

## Decisions
- **Fernet itself seals the cookie,** not the SDK's `seal_data`: that's the same in three lines, but loads the whole SDK. So `cryptography` becomes a dependency of ours.
- **`AppDeps` gets `sign_in: SignInDeps | None = None`:** a function that makes the client at its first use, the cookie password and the callback's address. `None` means that sign-in is off, and both addresses then lead to `/?sign-in=failed`.
- **The settings are checked together at the start:** all four or none, an empty one counts as none, and the password must make a `Fernet`.
- **The cookies:** `session`, with `Path=/api` for 365 days, and `sign-in` with the state and the verifier, `Path=/api/sign-in` for an hour. Both are `HttpOnly`, `Secure` and `SameSite=Lax`. The callback deletes the second one.
- **`app.sign_in.outcome` on the callback's span** is `signed_in`, `cancelled`, `not_started_here` or `failed`. A user is only `app.user.id`.

## Steps
1. `uv add workos cryptography`.
2. `backend/bootstrap/settings.py`: the four settings and the optional `workos_base_url`, with their check and tests. `backend/bootstrap/web.py` turns them into `SignInDeps`.
3. `backend/shared/session.py`: `SignInDeps`, sealing and opening the session, and the cookies' names and options.
4. The slices `sign_in` and `complete_sign_in`, registered in `backend/hosts/web.py`. The callback:
   - compares `state` with `secrets.compare_digest`
   - leads to `/?sign-in=done`, or to `/?sign-in=failed` after anything that went wrong
   - catches `WorkOSError`, which every failure of the SDK is, also a timeout
5. `backend/shared/telemetry.py`: for every address below `/api/sign-in`, overwrite `http.url` and `http.target` without their query, next to `_redact_client_ip`. Trace the SDK's calls.
6. The emulator: `npm --prefix frontend install --save-dev @workos/emulate`, with one user, `you@example.com`, in its config file. `make dev-workos` starts it on port 4100: `npx workos-emulate --port 4100 --interactive`, with `WORKOS_EMULATE_DISABLE_UPDATE_CHECK=1`. `make dev-backend workos=emulator` makes the API use it, by setting all five values in the command, because the owner's `.env` has Staging's. Add both to `.claude/settings.json`.
7. Unit tests, with the real SDK on an `httpx2.MockTransport`:
   - a sign-in from start to end: the cookie opens to the right user, session and refresh token
   - no cookie, another `state`, `error` instead of `code`, a code that WorkOS refuses, WorkOS down: each ends at `/?sign-in=failed`, without a session
   - the callback's span has no code in any attribute
   - settings: none, all, three of four, a password that isn't a Fernet key
   - sign-in is off: both addresses lead to `/?sign-in=failed`, and the rest of the app works
8. In `backend/CLAUDE.md` and `backend/.env.example`, describe the emulator and the settings. Update observability.md.
9. **Owner, before the push:** `make dev-backend` and `make dev-frontend`, then sign in at http://localhost:5173/api/sign-in with a real code. **After the push:** the same at https://langchain-quiz.com/api/sign-in.

## Out of scope
- Asking whether a session still counts, `/api/me` and signing out (6C)
- What the start page says after it (6D). Until then, both addresses just show the start page.
- End-to-end tests (6J)

## Done when
- `make check` and `make e2e` pass.
- With `make dev-workos`, `make dev-backend workos=emulator` and `make dev-frontend`, a sign-in as `you@example.com` ends on the start page, and the browser has the cookie `session`.
- `uv run --directory backend python -c "import sys, bootstrap.web; print('workos' in sys.modules)"` prints `False`.
- The owner has signed in with a real code, locally and on the live site, and both ended on the start page with the cookie. In Honeycomb, the callback's trace shows no code.

## Outcome
- **Live since December 30, 2026** (commit `58ae979`). The owner has signed in with a real code, on their own computer and on the live site. In Honeycomb, the callback's trace has `redacted` in place of its address.
- **No second try, and a new connection for each call.** The plan had one retry. Before it, the SDK sleeps for as long as WorkOS asks, up to a minute, but API Gateway gives up after 30 seconds.
- **In the traces, the whole address is `redacted`,** and not only its query. `http.route` still says which one it was.
- **Only `access_denied` counts as `cancelled`.** Any other error from WorkOS is `failed`.
- **`make_sign_in` has its own file,** `backend/bootstrap/sign_in.py`. The slice `sign_in` has no `handler.py`, because it decides nothing.
- **A wrong setting no longer prints any values** (`hide_input_in_errors`). Pydantic would have shown parts of the keys.
- **The two commands for the emulator aren't in `.claude/settings.json`.** The owner can add them, so that agents needn't ask each time.
