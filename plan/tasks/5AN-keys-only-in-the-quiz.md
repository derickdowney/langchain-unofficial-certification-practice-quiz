# 5AN: Keys only while taking a quiz or an exam

**Needs:** 5U, 5W, 5AI, 5AM
**Implements:** plan/spec/quiz-modes.md, plan/spec/design.md
**Who:** agent; the owner reviews the change

## Goal
Since 5U, every page has keys, and the start page shows a number next to almost everything. The owner found that too much. Afterwards, only taking a quiz or an exam has keys, and in a practice quiz it's plain to see which ones go back and forward by a question.

## Read first
- Completion notes of 5U, 5W, 5AI and 5AM
- plan/spec/quiz-modes.md ("Both modes") and plan/spec/design.md ("The keys")
- `frontend/src/shared/ui/useShortcuts.ts`, and in `frontend/src/features/take_quiz/` the files `QuizArrows.tsx` and `TakeQuizPage.tsx`

## The owner's decisions
From 2026-12-24:
- **Only "the entire quiz" and "the entire exam" have keys.** The start page and the results are for the mouse.
- **Enter still starts a quiz** on the start page.
- **There are keys to go "back a question" and "forward a question",** but not in an exam. It still has no way back (5D), so it has no arrows.

## Other decisions
The owner can change any of these.
- **The history, the progress and the dialogs have no keys either.** Nor are there hidden ones: what shows no key has none. So Space no longer starts a quiz.
- **← and → say what they do.** They were there since 5W, but only as two small signs, and right after an answer → did nothing. Now they are ← "Back" and → "Forward". Both are there from the first question on, and → also goes on from an answered question, like Enter.
- **The results of a practice quiz keep ←,** because it goes back a question. There it's "Back to question 10", or it would be too close to "Back to the start".
- **The minigame keeps Enter,** because jumping is all there is to do.
- **A touch screen looks as before.** There's no room for names next to "Next question", and → would do the same as that button.

## Steps
1. Remove the keys from the start page, the dialogs, the results, the history, the progress and the minigame's way back, and with them the props that number them. The settings must still wait until the unfinished quizzes are read (5U).
2. In `QuizArrows.tsx`, add the names. In `TakeQuizPage.tsx`, let → go on.
3. Take the rules for the removed keys out of `useShortcuts.ts` and `global.css`.
4. Unit tests: one file that opens every page and looks for keys, and the arrows. In the end-to-end tests, use the mouse outside a quiz.
5. Update quiz-modes.md, design.md, CONVENTIONS.md, and 5AJ, which planned number keys.

## Out of scope
- A way back in an exam. The owner doesn't want one.

## Done when
- `make check` and `make e2e` pass.
- A visitor takes a whole quiz and a whole exam with the keyboard alone, from "I understand" to the results.
- No page shows a key that isn't in the lists of quiz-modes.md ("Both modes").
- In both themes and in windows from 320 px on, the arrows and their names have room, and never cover "Next question".

## Completion notes
- **`src/app/keys.test.tsx` opens every page and looks for keys.** It also has the few exceptions.
- **`QuizArrows` now has `onBack` and `onForward`.** The class `looking-back` on its row decides whether a touch screen shows →, and how much room the row next to it leaves.
- **The settings wait as long as `continueQuiz` is `undefined`.** Before, they waited for the number of their first key. A test in `keys.test.tsx` holds that together with `SetupRoute`.
- **`useShortcuts` still looks only inside an open dialog.** No dialog has a key any more, so while one is open, nothing behind it reacts. The rule for controls in closed panels is gone, because nothing in a panel has a key.
- **Checked with the real questions in Chromium, Firefox and WebKit:** a practice quiz of 3 questions and the start of an exam with the keys, back and forward, the history, both dialogs, and the arrows in windows of 320 to 1440 px. All 76 checks passed in each of them. The end-to-end tests take a whole quiz and a whole exam with the keyboard alone, in Chromium.
- **A phone looks as before.** In Chromium and in WebKit, 17 of 19 pictures are identical to those of 5AM. The other two are the dialogs, without their 1 and 2. Nobody has tried it on a real phone.
- The unit tests noticed 33 of 33 deliberate mistakes.
- **`make e2e` can't find the database on the owner's computer.** The database was started before the repository moved into `main/`, and Compose names its project after the folder. `COMPOSE_PROJECT_NAME=langchain-quiz make e2e` works. `make db-up` without that name would try to start a second, empty database.
