# 6K: Say what an account keeps, and let visitors delete it

**Needs:** 6G
**Implements:** plan/spec/sign-in.md, plan/spec/disclaimer.md
**Who:** agent; the owner approves the text, and adds the link at WorkOS
**Status:** ready

## Goal
Before strangers can sign in, the site tells them what it keeps about them, and they can delete all of it by themselves.

## Good to know
- **What is kept:** each quiz with its answers and WorkOS's ID of the user, in our database. The email is at WorkOS, and for someone who signs in with GitHub also their name, picture and GitHub account. Traces have the ID, but no email.
- **The About page is in the owner's own words** (`frontend/src/features/read_about/AboutPage.tsx`).
- **`client.user_management.delete_user(id)`** ends the user's sessions too. A second time, it raises `NotFoundError`. The emulator can do it.
- **An answer may still be on its way.** `inTurn` in `frontend/src/shared/account/send.ts` lets the deletion wait for it (6G). Otherwise its quiz could come back in the account.
- **For up to five minutes,** a server that has just confirmed the session still accepts it (6C). Another device of the same person could save one more quiz in that time. That's accepted: its row has only an ID that no longer leads to anybody.
- **How the start page says something once,** and how signing out leaves nothing of the account on the screen, is in the slices `sign_in` and `sign_out` (6D).
- **`deleteAccountDatabase(id)`** in `frontend/src/shared/database.ts` deletes the account's quizzes from this browser, as in `SignOut.tsx` (6N). On the user's other devices they stay, although no page shows them any more: for `/api/me`, a deleted user is like a session that has ended, and that deletes nothing. The dialog promises more, so decide here how these devices learn of it.
- **One thing outlives signing out:** the ID of an account that said "No" to moving the browser's quizzes, in `localStorage["local-history-stays"]` (6I). With a deleted account, it should go too: `saveAnswer(id, false)` in `import_local_history/store.ts` does it, and `app/` has to join the two slices.
- **Quizzes that this account left in the browser** aren't in it. They stay when it's deleted, and are the browser's own history again.
- **WorkOS's sign-in page can show a link to a privacy policy:** in the dashboard, *Branding*, *Page Settings*.

## Decisions
- **The text is a section of the About page,** "If you sign in", also for visitors without an account. A suggestion for the owner to change:
  > Signing in is optional. It keeps your quizzes and your answers on this site's server, so that you have them on all of your devices. I only use them to show them to you, and to see whether the site works. WorkOS, the company that runs the sign-in for me, keeps your email address, and also your name and picture if you sign in with GitHub. You can delete all of it here at any time.
- **Below it, a signed-in visitor has the button "Delete account".** A dialog asks first: "Are you sure you want to delete your account?", "Your 12 quizzes, your stars and your progress will be gone on all of your devices.", with "No, keep it" and "Yes, delete it".
- **`DELETE /api/me` deletes the quizzes first, then the user at WorkOS.** The other way round, a failure in between would leave quizzes that nobody can delete any more. If the second step fails, the answer is 503, and trying again works: both steps can run twice.
- **The server forgets every session of this user,** not only this one. `Sessions` knows whose each one is, but its `forget` drops only one so far. Other servers follow within five minutes.
- **Then the cookie goes,** the browser forgets the account and deletes its database (6N), and the start page says "Your account was deleted."
- **Nothing is kept,** not even a note that there was an account. Whoever signs in again starts with an empty one.

## Steps
1. The slice `delete_account` in the backend, with `make_require_user`. Tests: with and without quizzes, twice, WorkOS down and then up again, another user's quizzes stay, and no session.
2. The section and the button on the About page, and the notice on the start page.
3. End-to-end tests: delete the account on one device. The other one is signed out at its next page load, and a new account with the same email has an empty history.
4. **Owner:** approve the text. In WorkOS, for Production, set the privacy link to `https://langchain-quiz.com/about`.
5. Update sign-in.md, and the About page in design.md and disclaimer.md.

## Out of scope
- Downloading one's data. Nobody has asked for it.
- The sign-in links (6L)

## Done when
- `make check` and `make e2e` pass.
- The owner has read the text on the page and approved it, in both themes and on a phone.
- On the live site, the owner signs in with a second email, takes a quiz and deletes the account. WorkOS no longer lists that user, and this shows 0: `SELECT count(*) FROM attempts WHERE user_id = '…'`, in Neon's console.
- WorkOS's sign-in page has the link, and it leads to the text.

## Outcome
- **The other devices ask.** Each page load names the account that the browser remembers. If nobody is signed in, the server asks WorkOS whether that user still exists. If not, the page deletes its copy too, and says why (`leaveDeletedAccount.ts`). That also helps if only the answer to the deletion got lost.
- **If the session is over before the "Yes",** the page says that the account was not deleted.
- **`https://langchain-quiz.com/about#sign-in` leads straight to the text,** so WorkOS gets this address, and not only `/about`. Of the three browsers, only Firefox jumps there by itself.
- **Tried with the real WorkOS,** in Staging: deleting takes less than a second, every session of the user ends, and the next sign-in shows WorkOS's normal page. The same email address gets a new ID.
- **`import_local_history/store.ts` is now `shared/account/declinedMove.ts`,** because `shared/` has to forget the "No" as well. The three notices share the class `.notice`.
- **A test of 6M** read a question before the page had marked its answer, and failed once. It waits now.
- **The owner did the rest on 2026-12-31:** WorkOS's pages have the link, and it leads to the text. On the live site, deleting a test account removed the user at WorkOS and their quizzes in Neon.
