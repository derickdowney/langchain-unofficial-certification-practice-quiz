# 5AA: Keep the button in view on a phone

**Needs:** 5Q, 5W, 5Z
**Implements:** plan/spec/quiz-modes.md, plan/spec/design.md
**Who:** agent; the owner reviews the change

## Goal
On a phone, "Submit", "Next question" and "See results" are always on the screen. The owner found that the button was "sometimes pushed down past the bottom of the screen", and wants to "never have to scroll down" on their iPhone.

## Read first
- Completion notes of 5Q, 5W and 5Z
- plan/spec/quiz-modes.md and plan/spec/design.md
- `QuestionCard.tsx` and `QuizArrows.tsx` in `frontend/src/features/take_quiz/`, and their styles in `frontend/src/app/global.css`

## Decisions
- **The button stays at the bottom right of the window,** in one row with the arrows, and "Correct" or "Incorrect" is next to it. It's there after a short question too, so the thumb finds it in the same place every time.
- **Only on a touch screen.** On a computer nothing changes: Enter presses the button from anywhere, and a mouse has a shorter way if the button is right below the choices.
- **The question scrolls away under the row.** The choices fade out above it, which shows that there are more.
- **The footer comes after the window's end.** Otherwise its theme button would be right below the button, and easy to press by mistake.
- **After an answer, the page shows what was marked.** Until now it scrolled to the button. Now that the button is always there, a correct choice that the visitor missed could be hidden behind the row.
- **The row keeps its place free before the answer,** also where there is no "Submit". Otherwise "Next question" could appear on top of the choice that was just tapped, and a second tap would skip the answer.

## Steps
1. In `QuestionCard.tsx`, put the status and the button into a `div` with the class `answer-row`. After an answer, scroll to the marked choices, and then to the button.
2. In `global.css`, let that row stick to the bottom of the window on a touch screen, and put the arrows on top of it.
3. Keep whatever the page scrolls to clear of the row, with one `scroll-padding` for the whole page in place of a `scroll-margin` on each control (see 5Z).
4. A unit test for the scrolling, and an end-to-end test on a phone.
5. Update plan/spec/quiz-modes.md, plan/spec/design.md and plan/CONVENTIONS.md. In 5H, say that the row has no room left for its button.

## Out of scope
- The start page, where "Start quiz" already stays in view
- The flag button (5H)

## Done when
- `make check` and `make e2e` pass.
- With all 194 questions, in both modes and on windows from 320 px wide, in Chromium and WebKit: the button is in view before and after every answer, and nothing covers it.
- On a computer, the question screen looks exactly as before.

## Completion notes
- **Before, in a window the size of an iPhone 15's,** "Submit" was below the window in 22 of the 39 multiple select questions in Practice Mode and in 27 in Exam Mode, by up to 228 px. On an iPhone SE it was in all 39. Now it never is, with 194 questions in the windows of seven phones and an iPad.
- **The page also moves less:** on that iPhone, a practice quiz moved it after 90 of 194 answers, and now after 31. An exam moved it after 45, and now after none. It only moves for a marked choice that is off the screen.
- On the narrowest phones, the row takes two lines when both arrows are there: "Incorrect" goes above the button.
- On a computer, 330 pictures of the question screen in each of three engines are identical to the ones from before, also after answers and a look back.
- The page is at least `100lvh` tall on a phone: as tall as the window gets once Safari's own bars are gone. With `100svh`, the footer would come into the window by itself then.
- The end-to-end test starts with one question on a usual phone. The others are in a window of 320 × 320, where every question is taller than the window. It fails for each of 11 deliberate mistakes in the styles and the scrolling.
- Checked in Playwright's builds of WebKit and Chromium with touch, not on an iPhone. The row sticks to the window in the same way as the arrows (5W) and "Start quiz".
