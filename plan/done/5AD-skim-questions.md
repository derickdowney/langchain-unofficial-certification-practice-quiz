# 5AD: Skim the questions in the review

**Needs:** 5Y, 5AB
**Implements:** plan/spec/quiz-modes.md, plan/spec/design.md
**Who:** agent; the owner looks at the result

## Goal
"Review Questions" is quick to skim. Every question showed all its choices there, which the owner called "a massive long wall of text". They want each question to be closed by itself, with its number, "Correct" or "Incorrect" and the question on it, so that someone can go through the ones they missed and open only those they want to read. Asked for on 2026-12-23.

## Read first
- Completion notes of 5Y and 5AB
- `frontend/src/features/review_results/QuestionList.tsx`, `frontend/src/shared/ui/useShortcuts.ts`, and the styles of the results in `frontend/src/app/global.css`

## Decisions
- **The whole question is on its line,** however long it is, because it's what the visitor skims. A click anywhere on it opens the choices.
- **Any number of questions can be open.** If opening one closed another, the page would jump.
- **The page moves only if it must.** If the choices open below the window or behind the arrows, it moves just far enough to show all of them. A question that is too long for that starts just below the banner.
- **No keys of their own,** because there can be hundreds. Tab goes from one to the next, and Enter or Space opens it.
- **All closed again** whenever the panel opens. The checkbox leaves open what is open.

## Steps
1. In `QuestionList.tsx`, put each question into `<details>`: its heading and its text into the `<summary>`, its choices below.
2. In `useShortcuts.ts`, leave a click on such a line to the browser.
3. In `global.css`, thinner lines and less space between the questions, so that more of them are on the screen.
4. Unit tests, and the end-to-end tests that open the review.
5. Update plan/spec/quiz-modes.md and plan/spec/design.md.

## Out of scope
- A button that opens or closes all of them
- The checkbox ticked from the start

## Done when
- `make check` and `make e2e` pass.
- In Chromium, Firefox and WebKit, on a phone and a computer: every question is closed at first, and shows its number, its result and its text. Opening one shows all its choices, wherever it was in the window. Not a word of the review is missing.
- The owner has seen it.

## Completion notes
- **About a quarter as long:** on an iPhone-sized window (393 px wide), the results with the wrong answers of an exam with 194 questions went from 21,466 px to 5,266.
- **The question's text could no longer be selected** in the first version, because `useShortcuts` stops the browser's own action for a press on any line that opens something. Now it does so only for lines with a key. So a click also gives a question the focus, and the next Enter or Space closes it again, as on most sites. A visitor who selects the text with the mouse opens the question too.
- The choices are on the page from the start, only closed. With all 194 questions on a CPU six times slower, the panel opens in 0.23 s, and it was 0.3 s before.
- Compared with the version before, in Chromium, Firefox and WebKit: each question has the same words and marks, and the rest of the site looks the same. What opens was in view from 188 starting positions, in windows from 320 × 568 to 1280 × 800 px, and closing moved nothing.
- Once it's open, a question fits in the window of an iPhone 15 (393 × 659 px, with the arrows) for 178 of the 194 questions. The others have long choices or code.
- The unit tests catch 9 of 9 deliberate mistakes.
- Checked in Playwright's builds of the three engines, not on an iPhone or with a screen reader.
