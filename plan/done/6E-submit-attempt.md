# 6E: Save a quiz on the server, answer by answer

**Needs:** 6C, 3B, 2C, 5F
**Implements:** plan/spec/history.md, plan/spec/observability.md
**Who:** agent
**Status:** ready

## Goal
The tables for quizzes, and the slices `save_attempt` (`POST /api/attempts`) and `submit_answers` (`POST /api/attempts/{id}/answers`). A signed-in user's quiz can then be on the server from its start, with each answer as soon as it's given. No page uses this yet (6G).

## Good to know
- **What they have to do** is in history.md, "In an account" and "The attempt format". The browser's types are in `frontend/src/shared/attempts/attempt.ts`.
- **`is_correct(choices, selected)`** in `backend/shared/grading.py` takes the choices as they are in `QuestionRevision.choices`. Ignore the `correct` that the browser sends.
- **Old quizzes lack fields,** and 6I will send them: `choice_order`, and `tags` and `only` in the settings. The settings of an old exam are `null`.
- **What's missing must stay missing.** With `tags: null`, the history page would crash. So save the settings with `model_dump(exclude_unset=True)`.
- **`settings` needs `JSONB(none_as_null=True)`.** Otherwise Python's `None` becomes JSON's `null`, which isn't an empty column.
- **A number that is too big for Postgres is a crash,** and not a refusal, unless the request's model has a limit. The same goes for lists without a limit.
- **`Base.type_annotation_map`** in `backend/shared/models.py` knows no lists of numbers. An index on the first column of a unique constraint comes with it.

## Decisions
- **`attempts`:** `id`, `user_id` (WorkOS's ID, a text), `quiz_id` (a UUID), `mode`, `settings`, `bank_version`, `started_at`, `finished_at`. Unique: `user_id` with `quiz_id`. The same quiz ID in two accounts is two quizzes.
- **`attempt_answers`:** `attempt_id` (deleted with its attempt) and `position` from 0 are the key. Then `revision_id`, `choice_order`, `selected` and `correct`. The last two are both empty or both filled, which the database checks.
- **The questions are fixed once the quiz is saved.** The same quiz with other questions is refused with 409.
- **The shared rule is in `backend/shared/attempts.py`,** because both slices need it: lock the quiz's row (`FOR UPDATE`), look which places are empty, load the choices of only those questions, grade, fill, and set `finished_at` if no place is empty any more. So two devices can't both win, and nothing is ever overwritten.
- **`finished_at`** is what the browser sends, or now if it sends none. It counts only for the request that fills the last place.
- **Answers have no gaps:** the first *n* questions have one, because the browser goes through them in order. A gap is refused with 422, and so are more answers than questions and an unknown revision.
- **`submit_answers` takes all answers so far,** not only the new one: `{"answers": [[1], [0, 2]], "finished_at": null}`. So an answer that got lost comes along with the next one. For 239 questions that's about 1.5 KB.
- **Both give back the same:** `{"answers": [[1], [0, 2]], "finished_at": null}`, as the account has them now, with 200. `submit_answers` gives 404 if the account doesn't have the quiz.
- **The limits are far above any real quiz:** 2,000 questions, 20 choices each, and 500 topics and tags.
- **On the request's span:** `app.quiz.id`, `app.quiz.mode`, `app.quiz.question_count` and `app.quiz.answer_count`.

## Steps
1. The two models in `backend/shared/models.py`, and `make migration name="attempts and their answers"`. It only adds, so the old code keeps working during the deploy.
2. `backend/shared/attempts.py`: which places to fill is a pure function. The queries are next to it.
3. The slices, with `make_require_user` (6C), registered in `backend/hosts/web.py`.
4. Tests:
   - a new quiz, one with some answers, and a finished one
   - every step twice: the second time changes nothing, and gives the same answer
   - a second answer to the same question doesn't count, and the first one comes back
   - two answers at the same moment, in two sessions of the database: one is saved
   - the last answer finishes the quiz, with the browser's time and without one
   - wrong grading from the browser is corrected
   - quizzes from before 5G, 5I, 5K and 5AK
   - every refusal: 401, 404, 409, 422, too long, and a number beyond 32 bits
   - another user's quiz with the same ID stays as it is
5. Update observability.md: these attributes are on the API's spans now.

## Out of scope
- Reading and deleting quizzes (6F), and everything in the browser (6G)

## Done when
- `make check` passes, with the test that compares the models with the migrations.
- With the emulator and the dev servers, a finished quiz of 239 questions is saved in one request. Print how long it takes: well below a second.
- After the push, https://langchain-quiz.com/api/health says `ok`, and the site works as before.

## Outcome
- Built as planned. One statement adds a quiz or locks it (`lock_or_add`), so the same new quiz can also come twice at the same moment.
- **Stricter than planned:** a revision must also belong to the question that was sent with it. Otherwise a quiz from another database would be saved with the wrong questions.
- **Less strict:** the visitor's limit may be any number, because the page has no upper limit either.
- The function for the times, planned for 6F, is here already: both answers have a time in them.
- 239 questions take about 40 ms when they come finished, and one more answer takes 11 ms. An answer needs 132 bytes in the database.
- Tried through PgBouncer too, because production has Neon's pooler, and with five devices at once on each of 170 quizzes.
- What a real browser had saved in IndexedDB came back exactly the same.
- **New outlines:** 6O, because one account could fill the database, and 6P, because nothing keeps a copy of the accounts. 6L now needs both.
