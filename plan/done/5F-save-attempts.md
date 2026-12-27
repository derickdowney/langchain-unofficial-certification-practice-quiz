# 5F: Save finished attempts in the browser

**Needs:** 5A, 5D
**Implements:** plan/spec/history.md (what an attempt records, and history without signing in), plan/spec/bank-loading.md (revision IDs)
**Who:** agent

## Goal
Every finished quiz is kept in the browser as an attempt: its mode, settings, questions, answers and times. The history (5G) and the retry of missed questions (5I) read them. Phase 6 sends the same JSON to the server, so this task fixes the format. Nothing new shows on the screen yet.

## Read first
- Completion notes of 5A, 5C, 5D and 5K. This file was written before those tasks were done. Where a name here differs from their notes, use theirs.
- `frontend/src/shared/database.ts`, `frontend/src/shared/quiz_settings.ts`, `frontend/src/features/take_quiz/`

## The format
In `src/shared/attempts/attempt.ts`. The names are in snake_case because this is the JSON that 6E's API receives.
```ts
export interface Attempt {
  /** The quiz's random ID. Saving the same attempt twice changes nothing. */
  id: string;
  mode: QuizMode;
  /** `null` in Exam Mode, which has no options. */
  settings: PracticeSettings | null;
  bank_version: string;
  /** Both in UTC, e.g. `2026-12-16T21:43:42.000Z`. */
  started_at: string;
  finished_at: string;
  /** One for each question, in the order they were asked. */
  answers: AttemptAnswer[];
}

export interface AttemptAnswer {
  question_id: string;
  /** The exact version of the question that the visitor saw. */
  revision_id: number;
  /** The ids of the chosen choices. */
  selected: number[];
  /** The browser's own grading. The server grades again and ignores this. */
  correct: boolean;
}
```
- **The score isn't in it.** It follows from the answers. An exam of 300 questions is about 22 KB.
- **Attempts are never thrown away,** unlike a quiz in progress. Later fields are optional, and the code that reads them allows for attempts without them. If an old field must change, convert the stored attempts in `upgrade` in `database.ts`.

## Decisions
- **The questions are saved too,** in a store of their own, once for each revision. The bank only has the newest version of each question, and the history must show what the visitor saw, even after an edit or when the question is retired. Many attempts share the same questions, so they aren't part of the attempt.
- **`shared/attempts/`,** because the quiz writes attempts, the history reads them (5G), the setup screen looks for missed questions (5I), and phase 6 sends them.
- **Saved in the click handler of "See results",** next to `quiz.finish`. An effect would run again after a refresh of the results.
- **If saving fails,** for example because IndexedDB is blocked, the results still show. The attempt is then missing from the history.

## Steps
1. In `src/shared/database.ts`, raise `VERSION` and add two stores: `attempts` (the key is the attempt's `id`) and `revisions` (the key is `revision_id`, the value is the question as it is in the bank).
2. Create `src/shared/attempts/attempt.ts` with the types above, and `store.ts` with `saveAttempt(attempt, questions)`. It writes the attempt and its questions with `put`, in one transaction, and ignores errors.
3. In `take_quiz/logic.ts`:
   - Add `startedAt` to `Quiz`, and pass it into `startQuiz`, like the ID. Raise `QUIZ_FORMAT`.
   - Add `toAttempt(quiz, finishedAt): Attempt`. `correct` comes from `isCorrect` in `shared/grading.ts`.
4. `useStartQuiz.ts` passes `new Date().toISOString()`. `TakeQuizPage.tsx` saves the attempt when the last question is done.
5. Tests:
   - `toAttempt`: both modes, the order of the answers, and a right and a wrong answer
   - `saveAttempt`: saving the same attempt twice leaves one, two attempts with the same questions store each question once, and a blocked IndexedDB throws nothing
   - the page: finishing saves one attempt, and a refresh of the results doesn't add another
6. Write the format into plan/spec/history.md, with a short example, because 6E and 6I build on it. Add the tags to the settings listed there. In plan/CONVENTIONS.md, add `attempts/` to the frontend's `shared/`.

On a developer's machine, `make db-reset` gives out the same revision IDs again, so old attempts can then show the wrong questions. Clear the site's data in that case. In production, a revision ID is never used twice.

## Out of scope
- Showing the attempts (5G), and reading them for the retry (5I)
- The server's tables and API (6E), and moving attempts into an account (6I)
- Quizzes that were never finished. They aren't attempts.

## Done when
- `make check` and `make e2e` pass.
- In a browser, with the placeholder bank: after an exam and a practice quiz on "Topic One", the database `langchain-quiz` has 2 entries in `attempts` and 10 in `revisions`. After reloading the results, it still has 2.
- plan/spec/history.md shows the format. Stop the servers you started.

## Completion notes
- Names as in the steps. `startQuiz(id, startedAt, request)`. `QUIZ_FORMAT` is 4, so a quiz in progress from before this deploy is ignored. The database's `VERSION` is 3. Both new stores use out-of-line keys, like the others.
- Added to the steps: a question goes into `revisions` with its choices sorted by id, which is their order in the bank (the importer numbers them by position). It's stored as it is in the bank, without one quiz's shuffle. So the order a quiz showed the choices in is lost. 5G shows them in the bank's order. If it must show the quiz's order, add an optional field to `AttemptAnswer`.
- 5K wasn't done yet, so `PracticeSettings` has no tags. `history.md` lists them as coming with 5K. Tags in `settings` need no other change here.
- The save runs in `next()` in `TakeQuizPage.tsx`, next to `quiz.finish`, and isn't awaited. The page test wraps the real `saveAttempt` in `vi.fn` to count the calls: one on "See results", none after the refresh, none before the end.
- Checked in headless Chromium on the dev servers: an exam (10 questions), then a practice quiz on Topic One (2), gave 2 attempts and 10 revisions, and still 2 after reloading the results.
- Docker restarted during this task and stopped `langchain-quiz-db-1`. It doesn't restart on its own. `docker start langchain-quiz-db-1` brought it back.
