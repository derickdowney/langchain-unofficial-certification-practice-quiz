# 5Z: Less text on the start page

**Needs:** 5O, 5U, 5X
**Implements:** plan/spec/quiz-modes.md, plan/spec/design.md
**Who:** agent; the owner reviews the change

## Goal
A visitor who arrives sees only a few words, and still knows what to choose. The owner found the start page too cluttered, and wanted "less text on the screen while ensuring that there's still enough info for a good UX".

## Read first
- Completion notes of 5O, 5U and 5X
- plan/spec/quiz-modes.md, plan/spec/design.md and plan/spec/disclaimer.md
- `frontend/src/features/configure_quiz/`, and "The setup screen" in `frontend/src/app/global.css`

## Decisions
The owner chose these two:
- **The links say "Continue exam (129 of 165)" and "Continue practice quiz (23 of 165)".**
- **Exam Mode is at the top, Practice Mode below it, and then the practice options.** Practice Mode is still the one that's chosen at first. In 5O the options couldn't be right below Practice Mode, because they would have pushed Exam Mode off the screen. Now it's above them.

The rest follows from the goal:
- **Each mode only says how it differs from the other:** "answers at the end" and "answers as you go". The number of questions is next to "Start quiz", and an exam shows its sections itself.
- **The options are one line, in line with the name "Practice Mode",** and nothing separates the two. The line only says what the visitor has changed, e.g. "Practice options: MCP, at most 20 questions". At first that's nothing.
- **No heading "Mode", and no sentence about the keys.** The names of the modes say it already, and the keys look like keys. Screen readers still call the group "Mode".
- **The banner, "Under construction" and the dialog on a first visit stay,** because plan/spec/disclaimer.md asks for them.

## Steps
1. In `ConfigureQuizPage.tsx`, change the order and the texts, and remove the sentence about the keys.
2. In `configure_quiz/logic.ts`, `describeSettings` leaves out what is as in `DEFAULT_SETTINGS`.
3. In `ContinueQuiz.tsx`, shorten the link. The dialog that deletes the quiz still has a whole sentence: "The exam is at question 129 of 165."
4. In `global.css`, put the options in line with the mode's name, with and without keys.
5. Unit tests and end-to-end tests. One of them checks that the whole page fits in the window of a small phone, so that it doesn't fill up again.
6. Update plan/spec/quiz-modes.md and plan/spec/design.md.

## Out of scope
- The text of the dialog on a first visit
- Removing "Under construction" (8L)

## Done when
- `make check` and `make e2e` pass.
- In Chromium, Firefox and WebKit, in both themes and down to 320 px wide: nothing scrolls sideways, and the options open with the mouse, a finger, their key, and Enter and Space on their line. The first options are then in view.
- With Tab, neither the banner nor the last row covers the control that has the focus.

## Completion notes
- On a computer, a first visit shows 24 words between the banner and the footer instead of 64. With two unfinished quizzes it's 31 instead of 77. On a phone 390 px wide, the first visit is 368 px tall instead of 513.
- **Fixed on the way: in Safari, Tab could move to an option that the last row covered,** such as the number field. Safari doesn't scroll to a control that is in the window, even if something covers it. So the page itself now keeps that room free, with `scroll-padding`, instead of each control with `scroll-margin`. "Start quiz" takes the room back with a negative margin. Without that, the page moved by up to 274 px when the button got the focus. The end-to-end tests run only in Chromium, so they don't notice the first problem.
- **Fixed on the way: the end-to-end test that deletes both quizzes (5X) could fail at random.** It reloaded the page while the browser was still saving the deletion, and that stopped it. Now the test looks in a second tab. A visitor would have to reload within a few milliseconds to bring a deleted quiz back.
- The results share some styles with this page, and look the same as before.
- Checked in Playwright's builds of the three engines, not on an iPhone or with a screen reader.
