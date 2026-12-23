# 5W: Look back at the earlier questions of a practice quiz

**Needs:** 5M, 5N, 5U
**Implements:** plan/spec/quiz-modes.md, plan/spec/design.md
**Who:** agent; the owner reviews the change

## Goal
In Practice Mode, a small back arrow is always at the bottom left of the window. It opens the question before, with its answer, so that the visitor can read it again and think about it. A forward arrow then leads back to the current question, but no further.

## Read first
- Completion notes of 5M, 5N and 5U
- plan/spec/quiz-modes.md and plan/spec/design.md
- `TakeQuizPage.tsx` and `QuestionCard.tsx` in `frontend/src/features/take_quiz/`

## Decisions
- **Only in Practice Mode.** An exam still has no way back (plan/spec/quiz-modes.md).
- **← is always there, and faded on question 1.** → is only there while the visitor looks back. Each goes one question at a time.
- **The arrows are the keys ← and →.** So the small key itself is the button, and there are no words next to it. A touch screen shows them too.
- **Also on the results,** where ← opens the last question. After a practice quiz they don't list the questions.
- **Looking back changes nothing:** no answer, nothing saved and nothing recorded. "Next question" stays on an earlier question, and leads forward like →.
- **Which question is looked at isn't saved.** A refresh opens the current one, as before. So the format of a saved quiz stays the same, and nobody loses an unfinished quiz.
- **An earlier question opens at its heading,** not at "Next question", because it's there to be read.

## Steps
1. Add `QuizArrows.tsx`, and draw the arrows in `KeyCap.tsx`.
2. In `TakeQuizPage.tsx`, keep how many questions back the visitor is. Keep the ticks of a multiple select question there too, so that they're still there after a look back.
3. In `useShortcuts.ts`, add the two keys. A focused code block keeps them, because it scrolls sideways.
4. Style the row: it sticks to the bottom of the window, and leaves whatever a key brings into view uncovered.
5. Unit tests, and an end-to-end test in a low window, where every question is taller than the window.
6. Update plan/spec/quiz-modes.md, plan/spec/design.md and plan/CONVENTIONS.md.

## Out of scope
- Jumping to any question, or a list of them. The history (5G) shows the questions of past quizzes.

## Done when
- `make check` and `make e2e` pass.
- In Chromium, Firefox and WebKit, on a phone and a wide window, the arrows are always in view and never cover "Next question" after an answer.

## Completion notes
- Names as in the steps. `QuestionCard` gets the ticks as `ticked` and reports them with `onTick`.
- After a refresh, an answered question now opens at its heading too, and not at "Next question". Enter still goes on.
- On a phone, the row takes 44 px of the window.
- **↑ and ↓ now scroll to the choice explicitly.** Firefox left some choices partly under the arrows, because `focus()` doesn't scroll to something that is already in the window.
- Measured on a phone's window in the three engines: after 45 answers each, the arrows were always in view and never covered "Next question".
- The tests fail without each of these: the row that sticks, the room below a button, the ticks that are cleared for the next question, the heading's focus, the code block's own keys, no arrows in an exam, and the limit of →.
- Checked in Playwright's builds of the three engines, not on an iPhone or with a screen reader.
