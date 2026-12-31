# 6C: Sign out, and find out who is signed in

**Needs:** 6B
**Implements:** plan/spec/sign-in.md, plan/spec/observability.md
**Who:** agent
**Status:** ready

## Goal
The slices `get_current_user` (`GET /api/me`) and `sign_out` (`POST /api/sign-out`), and one session check in `backend/shared/session.py` for every route that needs a session. 6E to 6K build on it.

## Good to know
Tried in December 2026 against the emulator, with the SDK 11.1.1:
- **What 6B left in `backend/shared/session.py`:** `UserSession` with `seal` and `unseal`, `UserSession.from_workos(answer)`, which also fits the answer to a refresh token, and `SESSION_COOKIE` with `set` and `delete`. A changed cookie must stay readable for the older code, in case of a rollback.
- **The client never tries twice** (`backend/bootstrap/sign_in.py`): the SDK would sleep for as long as WorkOS asks, up to a minute.
- **`authenticate_with_refresh_token(refresh_token=…)`** gives the same answer as signing in. WorkOS keeps the refresh token by default, but its documentation says to always store the one that comes back. The emulator gives out a new one each time.
- **Only `BadRequestError` with `.error == "invalid_grant"`** means that the session is over: signed out elsewhere, too old, or the user was deleted. Every other failure is a `WorkOSError` too, also a wrong API key, too many requests, a timeout or no connection. Catch that name: the SDK doesn't export the last two.
- **`get_logout_url(session_id=…, return_to=…)`** makes no request, and works long after the access token has expired. `return_to` must be the sign-out address registered in 6A: the start page, with the slash at the end. That works with the real WorkOS too, and ends the session there.
- **`Session.refresh()` and `Session.get_logout_url()` of the SDK don't fit.** The first gives a plain text for an outage and for a session that is over. The second fails once the access token has expired.
- **Headers on the injected `response` are lost** when a route raises or returns a `Response` itself. `HTTPException` takes `headers=`.

## Decisions
- **`Sessions` in `backend/shared/session.py` does the check:** it opens the cookie, and asks WorkOS only if this server hasn't had a confirmation in the last five minutes. It remembers up to 10,000 sessions, and forgets the oldest first. It takes the clock as an argument, for the tests.
- **Two requests at the same moment ask only once,** with a lock for each session. With the emulator, the second one would come with an old refresh token.
- **Three answers:** a user, nobody (no cookie, one that can't be opened, or `invalid_grant`), or "can't say" (WorkOS fails).
- **Two FastAPI dependencies are made from `deps`:** for nobody, `require_user` answers 401, and `optional_user` gives `None`. For "can't say", both answer 503. Both delete a cookie that no longer counts. If sign-in is off, nobody is signed in.
- **Both set `app.user.id`** on the request's span, and `Cache-Control: no-store` on the answer.
- **`GET /api/me` never fails for a visitor without a session:** 200 with `{"user": null}`. It needs no database, so it doesn't wake Neon.
- **`POST /api/sign-out` only opens the cookie, without the check,** so it also works while WorkOS is down, and without a session. It deletes the cookie, and gives `{"url": …}`: WorkOS's address, or just the start page. The start page is `/` on the site of `WORKOS_REDIRECT_URI`. The server also forgets the session.
- **No protection against other sites is needed beyond the cookie's:** it's `SameSite=Lax`, so a request from another site comes without it.

## Steps
1. `Sessions` and the two dependencies in `backend/shared/session.py`, with one `Sessions` for each app, in `SignInDeps`.
2. The slices `get_current_user` and `sign_out`, registered in `backend/hosts/web.py`.
3. Unit tests with a fake clock and the fixture `workos` (`backend/conftest.py`):
   - right after signing in, and 299 seconds later: WorkOS isn't asked. After 301 seconds, and on a new server: once
   - a new refresh token is written into the cookie, and the old one isn't used again
   - 500, 503, 429, 401 and no answer: 503, and the cookie stays. The next request asks again
   - `invalid_grant`: 401, and the cookie is deleted
   - no cookie, nonsense, or a cookie sealed with another password: nobody
   - two requests at once, in two threads: WorkOS is asked once
   - signing out: with a session, without one, and while WorkOS is down
4. A test in `backend/hosts/test_web.py`: signed in, `/api/me` gives the ID and the email. After `/api/sign-out` it gives `null`.
5. Add `app.user.id` to observability.md, and the session check to `backend/CLAUDE.md`: which dependency a new route takes.

## Out of scope
- Anything on a page (6D)
- `DELETE /api/me` (6K)

## Done when
- `make check` and `make e2e` pass.
- With the emulator and the dev servers: signed in, http://localhost:5173/api/me shows the user. It says `null` after this, typed into the browser's console on the start page: `fetch("/api/sign-out", {method: "POST"}).then((r) => r.json()).then(({url}) => location.assign(url))`. The emulator then leads back to the start page.
- `/api/me` without a cookie makes no request to WorkOS and none to the database: its trace has a single span.

## Outcome
- **Done on December 30, 2026.** With the emulator, it was tried in Chromium, Firefox and WebKit, and with a second server on port 8001: signed in, signed out, ended elsewhere, a copy of an old cookie, and an outage. With the real WorkOS (Staging), the owner's session went on after five minutes, and signing out led back to the start page.
- **One lock for all sessions,** and not one for each. Lambda gives a server only one request at a time.
- **A server also knows a session by its old refresh token.** So a browser that never got the new cookie stays signed in. The emulator replaces the token each time. The real WorkOS gives the same one back to a server with a secret key, so two servers can't get in each other's way.
- **Signing out without the cookie changes nothing.** Such a request may come from another website, which could sign visitors out otherwise.
- **`make_require_user` and `make_optional_user`** make the two dependencies from `deps.sign_in`.
- **`/api/me` without a cookie has three spans,** and not one: the tracing library adds two `http send` to every request. None is for WorkOS or the database.
