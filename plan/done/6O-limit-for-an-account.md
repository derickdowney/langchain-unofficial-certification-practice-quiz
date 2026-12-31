# 6O: Keep one account from filling the database

**Needs:** 6E
**Implements:** plan/spec/history.md
**Who:** agent; the owner looks at the result
**Status:** ready

## Goal
Nobody can fill the database with a single account, which would stop all the others from saving their quizzes. An account holds up to 100,000 answers. Once it's full, the page says so, and nothing that is already saved gets lost.

## Good to know
- **The database has room for 1 GB** on Neon's Free plan. Once it's full, everything can still be read, but nobody can save an answer any more, and no new questions can be published. Deleting rows isn't enough to get out of that: it also takes `VACUUM FULL`, or a paid plan (Neon's documentation, December 2026).
- **A real quiz takes little:** 7 KB for 50 questions. But the server accepts up to 2,000 questions in a quiz (`backend/shared/attempts.py`), and any number of quizzes. So a script with one account could fill everything within minutes. `infra/api.tf` lets through 20 requests a second.
- **The settings alone could do it too.** `SentSettings` allows 500 topics with 20 names of 200 characters, which is 2 MB for a quiz of one question. A real quiz has a few hundred bytes of them.
- **Measured with Postgres 18:** a real full account takes 14 MB, and the biggest that a script can make about 80 MB. Counting takes 9 to 43 ms on the owner's Mac.
- **Such an account's list still works:** `GET /api/attempts` with 100,000 answers is about 13 MB, compressed 1 MB, and takes a second on the owner's Mac (6F). Lambda is slower: with a quarter of a processor, which is less than it gives, the server needs 4 seconds. Its limit of 6 MB counts what is left after compression.
- **Visitors without an account wouldn't notice a full database:** their quiz only reads the questions.
- **Until now, the page gives up a quiz that the server refuses** with a 4xx (6G, `isRefused` in `frontend/src/shared/account/send.ts`), and records it as a bug (`quiz.refused`).
- **`loadHistory` and `clearHistory` stop if something couldn't be sent,** and so does signing out. With a full account they must go on, because clearing is the only way out.
- **What still has a note in the store `unsent` is safe from a load:** `readSentIds` and `readBeforeLoad` leave it alone.

## Decisions
The owner agreed to the first two on 2026-12-31:

- **An account holds up to 100,000 answers.** That's 2,000 quizzes of 50 questions, and little more than 1% of the database. A question counts from the start of its quiz, because it takes its place from then on.
- **A full one says:** "Your account is full. Clear your history to save more quizzes."
- **All settings together may take 10 MB,** with the same answer, because of the second trap above. No visitor gets there.
- **Only a new quiz is checked.** Whatever the account has already can always be finished.
- **No lock.** A few requests at the same moment can go past the limit together, by some megabytes and only once. With a lock, a script could keep every server waiting.
- **The status is 413,** which nothing else in the API answers. `ApiError` knows only the status.
- **A quiz may still have 2,000 questions,** and not 1,000 as suggested here before. The new limit does the job, and a growing bank never runs into it.
- **What doesn't fit stays in the browser,** with its note, so it's in this browser's history and is saved by itself once there is room. After the first that doesn't fit, no other new one is tried in the same round. Otherwise each answer would cost a request for every quiz that waits.
- **Whether the account is full is only in memory.** The next page load finds it out again, if there is something to save.
- **Signing out goes through,** and loses what didn't fit. The start page has said so by then.

## Steps
1. **Server** (`backend/features/save_attempt/`): `measure_account` in `db.py`, the refusal `account_full` in `handler.py`, 413 in `web.py`.
2. **`frontend/src/shared/account/fullAccount.ts`:** which account is full, and the hook `useIsFull`.
3. **`send.ts`:** one function saves a whole quiz, for `sendQuiz` and for `moveQuizzes.ts`, and remembers a 413. The note stays, and `all` stays true.
4. **`clearHistory`:** the notes of finished quizzes go as well, or these would come back. Then it sends what is left, such as an unfinished quiz.
5. **The sentence** on the start page, on the history page, and in the dialog that moves quizzes, in place of "didn't work".
6. **Documents:** history.md, architecture.md, observability.md, sign-in.md, design.md.

## Out of scope
- Somebody with a dozen accounts. Each needs its own email address or GitHub account.
- What else Neon's Free plan limits: the hours that the database is awake ([architecture.md](../spec/architecture.md#hosting)), and its transfer (4O).

## Done when
- `make check` and `make e2e` pass.
- With 100,000 answers in the local database, a new quiz gets a 413, an answer to an older one is saved, and both pages say the sentence. After "Clear history" it's gone, and the quiz is in the account.

## Outcome
- **Built as planned.** Whoever has less than 100,000 answers notices nothing.
- **A fault that was there before: Chrome could refuse to send a big quiz,** after two requests with a big quiz had failed. It allows requests with `keepalive` only 64 KB together, and counts each until its answer has been read. `api.ts` threw an error without reading the answer. Now it reads every answer to its end. Only a really full account in a real browser showed this, and no unit test. On the live site, the tracing reads the answers anyway, so it was probably never hit there.
- **If moving quizzes fails, the page knows why:** the account is full, or it just didn't work (`problem` in `useLocalQuizzes.ts`). Otherwise "Moving it didn't work" would have come up after the history was cleared.
- **Tried with 100,000 answers** in Chromium and WebKit: everything under *Done when*. In all three engines, clearing deletes a finished quiz that never got in, and saves the unfinished one.
- **38 planted mistakes:** the tests noticed 36. The other two have a test now. One was that a deletion must go through while the account is full, because it makes room.
- **Left as it is:** if a quiz was deleted on another device and this one goes on with it, a full account has no room for it any more. Then each step takes three requests, and after clearing the history it can come back once.
- **New: 4O.** Neon's Free plan also limits what comes out of the database, to 5 GB a month.
