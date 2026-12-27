# 5X: Delete an unfinished quiz from the start page

**Needs:** 5A, 5D, 5U
**Implements:** plan/spec/quiz-modes.md, plan/spec/design.md
**Who:** agent; the owner reviews the change

## Goal
On the start page, "Continue the exam" and "Continue the practice quiz" each have an ✕ next to them. It asks "Are you sure you want to delete your progress?", and then deletes that quiz. Its link disappears, and everything below moves up.

## Read first
- Completion notes of 5A, 5D and 5U
- plan/spec/quiz-modes.md and plan/spec/design.md
- `ContinueQuiz.tsx`, `useSavedQuiz.ts` and `store.ts` in `frontend/src/features/take_quiz/`

## Decisions
- **The confirmation looks like a question of the quiz,** with two numbered choices: 1 "No, keep it" and 2 "Yes, delete it". Visitors already know how that works, with the mouse, a finger or the keys. It also says which quiz it is about, and how far that one is.
- **Enter and Esc keep the quiz.** The start page teaches "a number, and then Enter", so with Enter for "delete", a reflex could throw away an exam of hundreds of questions.
- **The ✕ has its own number,** like every control of the quiz. The numbers below it move up when a quiz is deleted.
- **Only the unfinished quiz is deleted.** Finished quizzes are kept as attempts (5F).
- **No span of its own:** the browser's tracing already records the click.

## Steps
1. Add `deleteQuiz` to `store.ts` and `remove` to `useSavedQuiz.ts`.
2. Add the button and the dialog to `ContinueQuiz.tsx`. Each quiz now has two number keys, so `SetupRoute.tsx` counts in steps of two.
3. In `useShortcuts.ts`, a click with the mouse doesn't leave the focus on a button that opens a dialog. Otherwise the next Enter would open it again.
4. Unit tests, and an end-to-end test with both quizzes, the mouse and the keys.
5. Update plan/spec/quiz-modes.md, plan/spec/design.md and plan/CONVENTIONS.md.

## Out of scope
- The question that "Start quiz" asks before it replaces an unfinished quiz. It's still the browser's own box.

## Done when
- `make check` and `make e2e` pass.
- In Chromium, Firefox and WebKit, in both themes and down to 320 px wide, the ✕ is next to its link and easy to tap, and nothing scrolls sideways.

## Completion notes
- Names as in the steps. The dialog is part of `ContinueQuiz`, so each link has its own.
- With an unfinished practice quiz, the modes are now 3 and 4 instead of 2 and 3.
- The ✕ takes 44 × 40 px on a touch screen.
- The tests fail without each of these: the question before a deletion, the deletion in the browser's database, and the rule about the focus.
- Checked in Playwright's builds of the three engines, not on an iPhone or with a screen reader.
