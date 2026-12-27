# 5G: History screen

**Needs:** 5E, 5F
**Implements:** plan/spec/history.md
**Who:** agent; the owner looks at the result

## Goal
Visitors can look back at every quiz they finished in this browser: a list of attempts, and for each one the results and every question with its answer, as it was when they took it. Phase 6 shows the same screens for signed-in users, with attempts from the server (6G).

## Read first
- Completion notes of 3F, 5C, 5E, 5F, 5K and 5AB
- `frontend/src/shared/attempts/`, `frontend/src/features/review_results/`, `frontend/src/app/`

## The screens

| Address | What it shows |
|---|---|
| `/history` | "Your history", the way back, and one row per attempt, newest first: the chosen topics and tags (or "Exam", or "Practice quiz" if nothing was chosen), the date and time, and the score, e.g. "80%" and "8 of 10". Below the list: where it's kept. Without attempts: "You haven't finished a quiz yet." |
| `/history/<id>` | The same results as right after the quiz, with "Score per Topic" (5AB) and "Review Questions" (5Y). Below the heading: what the quiz was, and when. An unknown ID: "This quiz isn't in your history.", with a link to the list |

## Decisions
- **The way there is a small link, "Your history", below "Start quiz".** The owner chose it from a picture, over the line at the top of the page that plan/spec/design.md had proposed (5T). It only shows once there is a finished quiz.
- **The order of the choices is saved from now on,** as `choice_order`. Without it, the history would show them in the bank's order, where the correct ones come first in nearly every question.
- **Say where the history is kept,** in one faint line below the list: "Kept in this browser only. Safari deletes it after about a week without a visit." Safari does that to every site's data.
- **The dates are in the visitor's own language and time zone,** through `toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })`, inside `<time dateTime={attempt.finished_at}>`.
- **Nothing here needs the API.** The bank is only used for the order of the topics.
- **Topics that aren't in the course outline any more come last.** Otherwise their questions would be missing from the scores.
- **The browser's Back button comes back to the same place in a long list.** So the list stays in memory, and its heading takes the focus without scrolling.
- **The keys:** 1 is the way back, and 2 to 9 open the newest eight quizzes. Older ones have none.

## Steps
1. In `src/shared/attempts/`:
   - `attempt.ts` and `toAttempt` in `take_quiz/logic.ts`: add `choice_order`.
   - `store.ts`: add `readAttempts()`, newest first, and `readAttempt(id)`, which returns `{ attempt, questions }` or `null`. `questions[i]` belongs to `attempt.answers[i]`. Errors give an empty list and `null`.
   - `useAttempts.ts`: the hooks `useAttempts()` and `useAttempt(id)`, through TanStack Query with `networkMode: "always"`. Keep the default `staleTime`, so each visit to a screen reads again. Both give `undefined` while reading. 6G changes only these two hooks.
2. Create the slice `src/features/view_history/`:
   - `logic.ts`: `describeAttempt(attempt)`, with the texts of a row. The percentage is rounded down, as on the results page.
   - `HistoryPage.tsx` and `AttemptPage.tsx`. `AttemptPage` gets `renderResults` as a prop, because the results are another slice.
3. In `src/app/`, add `AttemptRoute.tsx`, which gives `AttemptPage` a `<ResultsSummary>`, a `<TopicScores>` and a `<QuestionList>`, and the two routes. While the bank is loading, or if it can't be loaded, pass no topics.
4. In `ResultsSummary.tsx`, add the props `about` and `back`. In `review_results/logic.ts`, let `scoreByTopic` add topics that aren't in `topics` at the end, with the topics above them if those are missing too.
5. Add the link to `ConfigureQuizPage.tsx`, and the styles to `global.css`.
6. Test all of it, also an attempt from before `tags` or `choice_order`, and one whose question isn't in the bank any more. Check the `dateTime` attribute and not the visible date, which depends on the machine's language and time zone.
7. Update plan/spec/history.md, plan/spec/quiz-modes.md, plan/spec/design.md, plan/CONVENTIONS.md, 5I and 5J.

## Out of scope
- Deleting attempts, and charts of progress over time
- Attempts from the server (6G), and moving them into an account (6I)
- Flags in the details (5H), and practicing missed questions (5I)

## Done when
- `make check` and `make e2e` pass.
- In a browser: after an exam and a practice quiz, the list has both, newest first. Their details show the same scores, questions and order of choices as right after each quiz.
- With the API stopped, both screens still open.
- At 320 px wide nothing scrolls sideways, and the owner has looked at both screens.

## Completion notes
- **Quizzes from before this task are in the history too,** back to the first one that 5F saved. They have no `choice_order`, so their choices are in the bank's order.
- **A row only says "Practice quiz" if nothing was chosen.** The first version had "Practice quiz: MCP" in each row, which was the same two words again and again. A past quiz's own page still has both.
- `showWholeRow` in `HistoryPage.tsx` is for Firefox. With Tab, it doesn't scroll to a row that is partly in view already, so the banner could cover the title of the row in focus. A click must not scroll, or it would miss the row.
- On the start page, "Your history" has the last number: 3 or 4, and up to 8 with two unfinished quizzes. Its row makes the page 36 px higher. That fits in every window measured, from 320 × 568 px, unless there are two unfinished quizzes in a window less than 585 px high. Then the end of the footer is below the window, but the link and "Start quiz" are not.
- With 200 exams of 194 questions each, on a CPU six times slower, the list was on screen after 0.27 s, and the start page after 0.15 s instead of 0.10 s. It needs no pages.
- Checked in Chromium, Firefox and WebKit: both modes show the same score, topics, questions and order of choices as right after the quiz, also with the API stopped. Quizzes finished in the version before are there with the same answers, and that version still works after a rollback. Back returns to the same place in a list of 40. Nothing scrolls sideways or overlaps in 11 widths from 320 to 1280 px. Without a finished quiz, the start page looks the same as before.
- The unit tests catch 30 of 30 deliberate mistakes.
- Not checked on an iPhone or with a screen reader. Safari's one week is from its documentation, and wasn't tried.
