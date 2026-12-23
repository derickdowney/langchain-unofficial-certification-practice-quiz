# 5I: Practice only the missed questions

**Needs:** 5G, 5K
**Implements:** plan/spec/quiz-modes.md (Practice Mode: retry), plan/spec/observability.md (quiz settings)
**Who:** agent; the owner looks at the result

## Goal
Practice Mode can ask only the questions that the visitor got wrong the last time. After an exam, the misses can then be practiced on their own until none are left.

This file also had an option for flagged questions. Flags are on hold (5H), so it was taken out before the work began.

## Read first
- Completion notes of 5B, 5C, 5F, 5G, 5K and 5O
- `frontend/src/features/configure_quiz/`, `frontend/src/shared/attempts/`

## Decisions
- **Missed means that the newest answer was wrong,** in any finished quiz of either mode. A right answer takes the question off the list. The list isn't stored: it is worked out from the attempts each time.
- **It is one more filter.** With topics or tags chosen as well, a question must match all of them.
- **Only questions that are still in the bank count.** A miss can belong to a retired question.
- **One checkbox in "Practice options", and nothing anywhere else.** The owner turned down flags because they add something to every question, so this must not add anything to a screen that visitors see without asking for it. The closed panel doesn't say that there is something to retry.
- **The checkbox is only there once something was missed.**

## Steps
1. In `src/shared/quiz_settings.ts`, add `only?: "missed" | null` to `PracticeSettings`, and `only: null` to `DEFAULT_SETTINGS`.
2. In `configure_quiz/logic.ts`, `missedQuestions(questions, attempts)` gives the missed questions. `useAttempts()` gives the newest attempt first, so go through them from the last to the first: a wrong answer adds the question, and a right one removes it. `describeSettings` names the choice.
3. In `ConfigureQuizPage.tsx`, add the checkbox "Only the ones I got wrong (12)" as the first of the options. Tab must reach it first after the panel opens.
4. In `take_quiz`, add `quiz.only` to `quizAttributes` ("missed" or "all"), and `app.quiz.only` to the table in plan/spec/observability.md. `QUIZ_FORMAT` stays as it is, so that unfinished quizzes go on (5K).
5. In the history, `chosen` in `describeAttempt` names the choice too. Attempts from before this task have no `only`, and must still open.
6. Tests: a question missed and then answered right, missed again later, a retired question, the filter together with a topic, and an end-to-end test from an exam to the history.

## Out of scope
- A button on the results page that starts the retry directly
- Missed questions from the server's history (6G)

## Done when
- `make check` and `make e2e` pass.
- In a browser: a first visit shows nothing of it. After an exam with 4 wrong answers it offers 4. A retry with 2 of them right leaves 2.
- The history shows that retry as "The ones I got wrong".
- The owner has seen it.

## Completion notes
- Names as in the steps. `matchingQuestions` and `practiceQuestions` didn't have to change: the page gives them a bank that has only the missed questions. The quiz still gets the whole bank, for its outline.
- The words are the same as those of the checkbox in "Review Questions".
- **Wrong answers in an unfinished quiz don't count yet,** because only finished quizzes are attempts. They count once the visitor finishes it.
- While the checkbox is ticked, it stays even at "(0)". That happens if the visitor gets the last ones right in another tab. Without it, they would see "No question matches" and nothing to untick.
- The numbers next to the topics and tags still count every question, as decided in 5K.
- Compared with the version before, in Chromium, Firefox and WebKit, at three sizes and in both themes: every other screen looks the same. Quizzes and history from before go on and open, also after a rollback.
- `app.quiz.only` was read from what the browser would send to Honeycomb. Nobody has looked at it in Honeycomb itself.
- With 200 exams in the history, on a CPU six times slower, the start page is as fast as before.
- Checked in Playwright's builds of the three engines, not on an iPhone or with a screen reader.
