# 6F: List and delete quizzes on the server

**Needs:** 6E
**Implements:** plan/spec/history.md
**Who:** agent
**Status:** ready

## Goal
The rest of the API for quizzes in an account: `list_attempts`, `clear_attempts`, `delete_unfinished_quiz` and `get_question_revisions`. With it, 6G can build every page from the account.

## Good to know
- **The pages need every quiz with all its answers,** not only a list of scores: the missed questions, the progress and the gold stars all follow from them. An answer is about 130 bytes, so 100 quizzes of 50 questions are 650 KB. Lambda can answer with 6 MB.
- **The browser compares times as text** (`isAhead` in `frontend/src/features/take_quiz/logic.ts`). It writes `2026-12-16T21:43:42.000Z`, but Pydantic would write `2026-12-16T21:43:42Z`, which counts as later. `to_browser_time` in `backend/shared/attempts.py` writes them right, and `SavedAnswers` there shows how a model uses it.
- **Postgres sorts the keys of `settings`,** and writes a limit of `1e+23` with all its digits.
- **For the tests,** `backend/conftest.py` has `api`, `open_api`, `bank`, `make_quiz` and `saved_quizzes`.
- **An empty field isn't a missing one.** For a quiz from before 5G, `choice_order` must be left out: with `null`, `readAttempt` in `frontend/src/shared/attempts/store.ts` would fail. But `selected: null` and `correct: null` must be there for an open question.
- **`FAULT_INJECTION` can't break a route with an ID in its path,** because it compares whole paths.
- **A revision never changes,** and retired questions keep theirs. The bank only has the latest ones.

## Decisions
- **`GET /api/attempts`** gives `{"attempts": […]}` in the attempt format, the unfinished ones too, sorted by `finished_at` or else `started_at`, the newest first. One request, no pages: that can come once somebody has hundreds of quizzes.
- **`DELETE /api/attempts`** deletes the finished ones, and answers 204.
- **`DELETE /api/attempts/{id}`** deletes that quiz if it's unfinished, and always answers 204: also if it's gone, or was finished on another device in the meantime. Then the finished one stays, and shows up in the history.
- **`GET /api/question-revisions?id=1&id=2`** gives `{"questions": […]}`, each just like a question in `GET /api/question-bank`, with its `revision_id`. At most 100 at once. An unknown ID is left out. It needs no session, because every question is public, and browsers may keep the answer for a year (`immutable`).
- **The shape of a question is repeated** from `features/get_question_bank/web.py`, because slices don't import each other and this is only the second user.
- **Every query has `user_id` in its `WHERE`,** also the ones that find a quiz by its ID.

## Steps
1. The four slices, registered in `backend/hosts/web.py`. The first three use `make_require_user`.
2. Tests:
   - what 6E's `save_attempt` has taken comes back just as it was sent, apart from `correct`. Compare the JSON as text, with its keys sorted, for a new, an old and an unfinished quiz
   - the order
   - clearing leaves the unfinished ones, and everything of other users
   - deleting an unfinished quiz, a finished one, an unknown one, and another user's
   - revisions: an old one of a changed question, one of a retired question, an unknown ID, 101 IDs, and none
   - 401 without a session, for the first three
3. The number of quizzes goes on the span of `list_attempts`, as `app.attempts.count`. Add it to observability.md.

## Out of scope
- Everything in the browser (6G)
- An ETag for the list. It would save traffic, but not the work of the database.

## Done when
- `make check` passes.
- With the emulator, the dev servers and 100 made-up quizzes of 50 questions in the development database, `GET /api/attempts` takes less than a second. Print its time and size.

## Outcome
Done in December 2026, as planned. No page uses the four addresses yet: that's 6G.
- **The list is a single query.** With one for the quizzes and one for their answers, another device could finish a quiz in between, and the list would contradict itself. Postgres puts each quiz's answers together as JSON.
- **Browsers may keep only a complete answer of `GET /api/question-revisions`.** If an unknown ID was left out, they ask again the next time, because that revision could exist later.
- **A question's tags are today's,** also for an old revision. No page reads those.
- **`BrowserTime` in `shared/attempts.py`** is the type for every time that goes to the browser.
- **Measured on the owner's Mac** with the real questions: 100 quizzes of 50 take 41 to 91 ms (641 KB, or 59 KB compressed), and came back exactly as they were sent. 982 quizzes take half a second (6.3 MB, or 0.5 MB compressed).
- **40 devices at once,** in 8 accounts, started, answered, finished, listed, deleted and cleared quizzes: no error, no finished quiz lost, no unfinished one cleared.
- **A browser test from 6N failed in 3 of 40 runs,** because it went back before the quiz had opened. It waits for the quiz now.
