# Sign-in

What a signed-in user's account keeps is in [history.md](history.md#in-an-account).

- **Signing in is optional.** It's for a history that lasts, and for going on with a quiz on another device. Everything else works without an account, and while the API is down.
- **WorkOS AuthKit does it,** on a page of theirs: with a six-digit code by email, or with GitHub. The first time with GitHub, it asks for a code by email too. There are no passwords. The page's title says that the site is unofficial ([disclaimer.md](disclaimer.md)).
- **"Sign in" is on the start page and on the history page** ([design.md](design.md#signing-in-and-out)). Both say in one sentence what it's for. Nothing else on the site asks a visitor to sign in, and no dialog does.
- **The links are there while the API is down too,** because the page can't know that beforehand. The browser then shows its own error, and the Back button leads back.

## The addresses

| Address | What it does |
|---|---|
| `GET /api/sign-in` | Leads to WorkOS's page. A cookie remembers for an hour what this sign-in has to come back with (`state`, and the verifier of PKCE) |
| `GET /api/sign-in/callback` | WorkOS leads back here with a one-time code. The backend exchanges it, and writes the session's cookie |
| `POST /api/sign-out` | Deletes the cookie, and gives the address at WorkOS that ends the session there. The page goes to it, and from there back to the start page. It works while WorkOS is down, too |
| `GET /api/me` | `{"user": {"id": …, "email": …}}`, or `{"user": null}`. With `"deleted": true` if the account that the page remembers is gone |
| `DELETE /api/me` | Deletes the account, with everything in it ([below](#deleting-an-account)) |

- **Signing in always ends on the start page.** Its address says how it went, until the page has read it: `/?sign-in=done`, or `/?sign-in=failed` for any reason. If nobody is signed in then, the page says "Signing in didn't work. Please try again." It never starts again by itself: with cookies blocked, that would go round and round.
- **WorkOS gets five seconds to answer, and no second try.** If the visitor tries again, WorkOS still knows them, and they're through in a moment.
- **After `done`, the start page says only "Signing you in…"** until `/api/me` has answered. That can take seconds if another server has to start for it. Before that, the page can't know whose quizzes to show, or where to save a new one. If it doesn't answer, or knows nobody, signing in didn't work.
- **It opens WorkOS's page for signing in, not the one for signing up.** WorkOS keeps the two apart. The first doesn't know a new visitor's email address, so they have to click "Sign up" once. The second would turn away everybody who has an account, on each new device.
- **The callback counts only for a sign-in that the same browser has started.** Otherwise someone could sign a visitor in to an account that isn't theirs.
- **The question bank stays public.** The addresses for quizzes need a session, and answer 401 without one, or if the page means somebody else's account ([history.md](history.md#in-an-account)).

## The session
- **It's one cookie, `session`,** which only the server can read (sealed with Fernet). It holds WorkOS's ID of the user, their email, the session's ID and its refresh token. JavaScript can't see it, no other site can use it, and it goes only over HTTPS and only to `/api` (`HttpOnly`, `SameSite=Lax`, `Secure`). Browsers make an exception for `localhost`.
- **It lasts a year at most, and 60 days without a visit** (set at WorkOS).
- **Only a page load writes it,** and never a request in the background. Safari would delete it after 7 days otherwise, because the site has two servers with very different IP addresses. So the callback writes it, and nothing else does, as long as WorkOS keeps the same refresh token, which is its default.
- **Each server asks WorkOS at most every five minutes** whether a session still counts, and remembers the answer in memory. So a session that has ended elsewhere, or a deleted user, can go on for five minutes.
- **Only WorkOS's `invalid_grant` ends a session:** the answer is 401, or `{"user": null}` from `/api/me`, and the cookie goes. If WorkOS fails in any other way, the answer is 503, and the visitor stays signed in. The SDK's own `Session.refresh()` can't tell these two apart, so the backend uses `authenticate_with_refresh_token` instead.

## On the pages
- **The browser remembers who is signed in** (the ID and the email, in `localStorage`). So the right history is there at once, and also offline. `GET /api/me` confirms it once for each page load. If that fails, the remembered user stays.
- **"Sign out" is on the start page** ([design.md](design.md#signing-in-and-out)).
- **A quiz keeps the account that it was opened with,** even if the page finds out only then that somebody is signed in, or that a session has ended.
- **Signing out first sends what the account doesn't have yet. Then it deletes everything of the account from this browser,** because the next person at a shared computer shouldn't see it. Only the ID of an account that didn't want the browser's own quizzes stays, so that nobody asks it again ([history.md](history.md#from-the-browser-into-an-account)). Other tabs load themselves again, and so does a page that the Back button brings back. If sending or signing out doesn't work, the visitor stays signed in, nothing is deleted, and the page says so. A quiz that a full account has no room for doesn't hold it up, and is lost.
- **A session that ends by itself deletes nothing.** The pages show the browser's own quizzes again. The account's wait for the next sign-in, because they may have answers that the server doesn't have yet.

## Deleting an account
- **The About page says what an account keeps,** to everybody, below "If you sign in". WorkOS's page has a link to that part, `/about#sign-in`. A signed-in visitor also has the button "Delete account" there, and a dialog asks before anything happens.
- **The server deletes the quizzes first, and then the user at WorkOS.** The other way round, a failure in between would leave quizzes that nobody can delete any more. If the second step fails, the answer is 503, the visitor is still signed in, and the page says that it didn't work. Trying again is fine, because both steps can run twice.
- **Then every session of this user is over,** and the browser deletes its copy of the account, as after signing out. It also forgets a "No" to moving its own quizzes. Those stay, because they aren't in the account. The start page says "Your account was deleted."
- **Their other devices do the same at their next page load.** Each page load asks `GET /api/me`, and names the account that the browser remembers (`X-User-Id`). If nobody is signed in, the server asks WorkOS whether that user still exists. Only WorkOS's own code for "not found" counts as a no, because the browser deletes its copy after that. If WorkOS doesn't answer, nothing changes, and the next page load asks again.
- **If the session is over before the visitor says "Yes",** nothing is deleted. The page says so, because the button is gone then, and that would look as if it had worked.
- **Nothing is kept,** not even that there was an account. Whoever signs in with the same email address again gets a new ID, and an empty account.
- **The nightly copies of the database have the quizzes for up to a week longer** ([architecture.md](architecture.md)). The About page says so. If one of them is used for a repair, deleted accounts stay deleted.
- **Two things can stay, and lead to nobody.** For five minutes, another server can still accept a session of the deleted user, and save a quiz from another device. And a browser whose session had already ended by itself doesn't ask about the account any more. No page shows its copy.

## Settings
- **Four of them, all or none:** `WORKOS_API_KEY`, `WORKOS_CLIENT_ID`, `WORKOS_COOKIE_PASSWORD` and `WORKOS_REDIRECT_URI`. Without them sign-in is off: `/api/me` says that nobody is signed in, and the rest works as before. If one is missing, or the password isn't a key, the app doesn't start, so a deploy leaves the older version live. Any other wrong value shows only when somebody signs in.
- **The cookie password is a Fernet key:** 32 random bytes in URL-safe base64. Changing it signs everybody out.

## Without WorkOS
Development and the end-to-end tests use WorkOS's own emulator, the package `@workos/emulate`. `make dev-workos` starts it, with the user `you@example.com` (`frontend/workos-emulate.config.yaml`). Once that account is deleted, only a restart brings the user back. `make e2e` starts another one, and each test makes up its own user. It has a page to sign in on, and the backend talks to it through the real SDK (`WORKOS_BASE_URL`). So neither needs an account, a key or the network. A check of the live site can't use it (7E).

## Personal data
- **Our database has no table of users.** Each saved quiz has WorkOS's ID of its user. The email is only at WorkOS, in the cookie and in the user's own browser. For someone who signs in with GitHub, WorkOS also has their name and picture, and we don't use them.
- **Traces have only that ID,** as `app.user.id`, and whether a visitor is signed in ([observability.md](observability.md)). They stay when the account is deleted, but then the ID leads to nobody.
