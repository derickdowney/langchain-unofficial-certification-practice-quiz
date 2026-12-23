# 5N: Mark each choice as picked right, picked wrong or missed

**Needs:** 5E, 5M
**Implements:** plan/spec/quiz-modes.md (Practice Mode: what the user sees after an answer; Exam Mode: the list of every question)
**Who:** agent; the owner looks at the result
**Branch:** `new-green-ux`, where the owner lets the agent stage and commit. Nothing goes live until the owner merges it into `main`.

## Goal
After an answer, the visitor sees at a glance how they did on each choice. A choice they picked gets a green check mark if it's right, or a red cross if it's wrong. A correct choice they didn't pick says that they missed it, and isn't green. The list of every question after an exam uses the same marks.

## Read first
- Completion notes of 3J, 5D, 5E and 5M
- `frontend/src/features/take_quiz/QuestionCard.tsx` and `TakeQuizPage.test.tsx`
- `frontend/src/features/review_results/QuestionList.tsx` and `QuestionList.test.tsx`
- `frontend/src/app/global.css`, from "One question of a quiz" to "The setup screen"

## Today's behavior
Every correct choice is green, picked or not, and says "Correct answer". Every picked one says "Your answer" and is blue, unless it's correct: then it has both classes, and the green rule wins because it comes later. So blue only ever means "picked wrong", and nothing says so.

It's worst in multiple select. With 2 of 3 correct choices picked, all three are green, and the only sign of a mistake is the small "Incorrect" below them. The owner: a correct choice that I didn't select looks green, "which makes me feel like I got it correct even though I didn't".

## Decisions
The rule: **the color says how the visitor did, not what the correct answer is.**

| The choice is | Picked | Not picked |
|---|---|---|
| **correct** | green, "✓ Your answer: correct" | amber with a dashed border, "Correct answer you missed" |
| **not correct** | red, "✗ Your answer: incorrect" | nothing, as today |

Four styles for a missed choice were drawn with the app's CSS and compared in headless Chrome:
- **Amber, and not a green outline.** Any green still reads as a point won, which is the problem to solve. Red as well made the correct answer of a single choice question look wrong. Without a color, it was easy to overlook in multiple select.
- **Only picked choices get a check mark or a cross,** so those two always judge what the visitor did. The dashed border is the missed choice's own sign: it looks like a gap.
- **One mark for each choice,** instead of "Correct answer" and "Your answer" side by side. All three fit on one line on a phone 320 px wide.
- **The verdict gets the same signs:** "✓ Correct" or "✗ Incorrect", below the choices and in the headings after an exam.
- **Never color alone.** The words say it all, and the signs and the dashed border help people who can't tell red from green. Each color has a contrast of at least 6.7:1 on its background: `#116329` on `#e9f7ec`, `#a0111f` on `#fdeeef` and `#7d4e00` on `#fff8e5`.
- **Nothing changes while an exam is running.** A picked choice stays blue and says "Your answer", because blue means "picked, not graded yet". The same goes for a ticked box before "Submit".
- **CSS draws the signs,** with `content: "✓" / ""`. The empty text after the slash keeps screen readers from reading them out on top of the words. Both screens then get them from one place.
- **Each slice keeps its own copy of the words,** as 5E decided for the rest of this markup. There are only two users (CONVENTIONS.md, rule 5).

## Steps
1. In `QuestionCard.tsx`:
   - Give each choice at most one mark: `right`, `wrong`, `missed`, or `chosen` for a picked choice in an exam. Its class is `choice-<mark>`, and its words are in a `<span className="choice-mark">`. The classes `choice-correct` and `choice-marks` go away.
   - In the status, put the word in a `<span>` with the class `answer-right` or `answer-wrong`, as the headings in `QuestionList` have. The `<p role="status">` stays there from the start, or screen readers miss the text.
2. In `QuestionList.tsx`, do the same with `right`, `wrong` and `missed`.
3. In `global.css`:
   - Add the rules for the three marks **after** the one for `.choice:has(:checked)`, and write them as `.choice.choice-right`. A plain `.choice-right` loses to it, and every picked choice in multiple select stays blue. This happened while comparing the styles.
   - Draw the signs for the marks and for the verdict in one rule each. `.answer-right` and `.answer-wrong` get their color once, for both screens.
   - `.choice-mark` holds one text, so it no longer needs its flex layout.
4. Unit tests. They don't load the CSS, so they check the words and the classes:
   - In `TakeQuizPage.test.tsx`, update the names, e.g. "Blue Your answer: correct". Add a multiple select answer with all four cases: picked right, picked wrong, missed, and left alone.
   - `expectNoFeedback` must also look for the new classes, and for "correct" in lower case, or it can't fail any more.
   - In `QuestionList.test.tsx`, the marks of a right, a wrong and a half-right answer.
5. In `e2e/quiz.spec.ts`, add a test in a real browser, where the CSS counts. On "Select all the even numbers.", pick 2 and 3. Then 2 is right, 3 is wrong, 4 is missed and 7 is left alone, and all four have different backgrounds. Compare them with each other, not with fixed colors, so that a new shade doesn't break the test.
6. In plan/spec/quiz-modes.md, describe the marks under "Practice Mode", and say under "Exam Mode" that the results use them too.

## Out of scope
- Partial credit, or a count such as "2 of 3 found". A half-right answer stays wrong.
- An explanation of each answer (not planned, plan/spec/scope.md)
- The list of every question after a practice quiz (5G shows it in the history)

## Done when
- `make check` and `make e2e` pass.
- `grep -rnE "choice-correct|choice-marks" frontend/src` finds nothing.
- The new end-to-end test really checks the colors: put the rule for `.choice:has(:checked)` after the new ones, and it fails. Change it back.
- In a browser, for each question type, right and wrong: the marks are as in the table, also in the list after an exam. During the exam nothing says what is right or wrong.
- The signs show in Chrome, Firefox and WebKit (Safari's engine), and none of them is part of a choice's accessible name.
- At 320 px wide nothing scrolls sideways, and each mark fits on one line.
- The owner has looked at it, on a wide window and a narrow one. Stop the servers you started.

## Completion notes
- `MARKS` (the words) and `markOf` (which mark a choice gets) are in both `QuestionCard.tsx` and `QuestionList.tsx`. The verdict is a `<span>` with `answer-right` or `answer-wrong`, so both screens get its color and sign from the same CSS.
- The marks are bold, except "Your answer" during an exam. Compared pixel by pixel with `main`, at 760 and 320 px: a running exam and every question before its answer look exactly the same. After an answer the card is as tall as before, or 21 px shorter in multiple select at 320 px, where the two old labels didn't fit on one line.
- Checked in Chromium, Firefox and WebKit. Browsers older than Safari 17.4 (March 2024) or Firefox 128 (July 2024) don't know the slash in `content`. They show the words and the colors, but no sign.
- With simulated red-green color blindness, the red and green backgrounds look the same. The signs, the words and the dashes still tell the marks apart.
- Ten mistakes made on purpose, each in its own copy of the app, all failed a test. One was putting the blue rule last, which only the end-to-end test can see.
- The end-to-end tests are type-checked without the DOM's types, so `getComputedStyle` isn't known there. `toHaveCSS` with `{ pseudo: "before" }` reads a sign.
- For 5G: `QuestionList` brings the marks to the history. For 5H: amber now means "missed", so the yellow background planned for "Remove flag" should look clearly different.
- Still open: the owner's look at it, the last item under *Done when*. Tick 5N in plan/README.md after that.
