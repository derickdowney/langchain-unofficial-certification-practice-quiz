# 5Y: Review the questions after a quiz

**Needs:** 5E, 5O, 5W
**Implements:** plan/spec/quiz-modes.md, plan/spec/design.md
**Who:** agent; the owner reviews the change

## Goal
After a quiz in either mode, the visitor can go through every question with their own answer and the correct one, or only the ones they got wrong, to think about their mistakes. This was only there after an exam, always open, and called "Every Question". Now it's a panel, "Review Questions", which stays closed until the visitor wants it.

## Read first
- Completion notes of 5E, 5O and 5W
- plan/spec/quiz-modes.md and plan/spec/design.md
- `frontend/src/app/routes.tsx` and `frontend/src/features/review_results/QuestionList.tsx`

## Decisions
- **One panel for both modes,** which looks and works like "Practice options" (5O): one line with its key and a triangle.
- **Closed whenever the results open,** also after a refresh, or after a look back at the last question with ← and →. While the results stay open, the panel remembers the checkbox.
- **The keys count from the top:** 1 goes back to the start, 2 opens and closes the panel, and 3 is for the checkbox, which used to be 2.
- **The page moves only if it must.** If the first question would open below the window or behind the arrows, the panel moves up to the banner. Otherwise its line stays where the mouse is.
- **The questions are only there while the panel is open.** So the results show faster, and the key of a hidden checkbox does nothing.
- **No checkbox if no answer was wrong.** Short practice quizzes are often all right, and the checkbox would then leave nothing to see.

## Steps
1. In `routes.tsx`, show `<QuestionList>` after both modes.
2. In `QuestionList.tsx`, put the list into `<details>`, and leave out the checkbox if nothing was wrong.
3. In `global.css`, share the styles of the start page's panel.
4. Unit tests, and the review in the end-to-end tests of both modes.
5. Update plan/spec/quiz-modes.md, plan/spec/design.md, and the tasks that use the list: 5G, 5H and 5J.

## Out of scope
- Practicing only the missed questions (5I)

## Done when
- `make check` and `make e2e` pass.
- In Chromium, Firefox and WebKit, in both themes and down to 320 px wide: the panel opens and closes with the mouse, a finger, its key, and Enter and Space on its line. The first question is then in view, and nothing scrolls sideways.
- The start page looks exactly as before.

## Completion notes
- `QuestionList` opens the panel itself, in the line's `onClick`, so that the panel and its questions appear together. It must stop the browser from toggling it too, or a click opens and closes it at once. Only the end-to-end tests notice that: jsdom does the two in another order.
- With all 194 questions on a CPU six times slower, the results show after 0.03 s instead of 0.3 s. Opening the panel takes 0.3 s there, and 0.06 s at full speed.
- **Fixed on the way: the end-to-end test of the arrows (5W) failed in about 3 of 10 runs.** With the test question "What does this print?" among the first three, Chromium counted 0.6% of the arrow as outside the window, because the code's height ends between two pixels. Nobody can see that, so the test now allows for part of a pixel.
- Checked in Playwright's builds of the three engines, not on an iPhone or with a screen reader.
