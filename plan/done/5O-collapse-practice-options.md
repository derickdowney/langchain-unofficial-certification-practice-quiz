# 5O: Collapse the Practice Mode options into one line on the start page

**Needs:** 5D, 5M
**Implements:** plan/spec/quiz-modes.md (Practice Mode: choosing the options)
**Who:** agent; the owner looks at the result
**Branch:** `collapse-practice-options`. The owner asked the agent to commit this file by itself, and stages everything else as usual. Nothing goes live until the branch is merged into `main`.

## Goal
The start page opens with only the two modes and "Start quiz". The order, the number of questions and the topics are one click away, in a panel that is closed at first. The panel's one line says what is chosen, so a closed panel never hides a choice.

## Read first
- Completion notes of 5C, 5D and 5M
- `frontend/src/features/configure_quiz/`, and "The setup screen" in `frontend/src/app/global.css`
- `frontend/e2e/quiz.spec.ts`

## Today's behavior
With the 164 real questions, the start page has 16 controls, and 14 of them are Practice Mode options. It is 1119 px tall in a laptop window of 800 px, and 1436 px on a phone of 667 px. Each new topic from the course makes it longer. The owner: "it's too much clutter when you land on the page".

No unfinished task changes this. 5K (tags) and 5I (flagged and missed questions) would each add another group of options.

## Decisions
**One panel below the modes, closed when the page opens:** "▸ **Practice options**: every topic, shuffled, all questions". A click opens the same options as today, in the same place.

Other ideas, of which the first two were drawn with the app's CSS and the real questions:

| Idea | Why not |
|---|---|
| A row for each option, with its value | Three rows are still clutter, and 5K and 5I would make it five |
| A "Customize" link that opens a dialog | A second dialog right after the disclaimer, for options that fit on the page |
| A second page for the options | One more step for everyone, and Enter would no longer start the quiz right away (5M) |
| The panel right under Practice Mode, above Exam Mode | Opening it pushes Exam Mode off the screen |

- **The line says what is chosen,** open or closed. This also tells a new visitor what the panel is for:
  - the topics: "every topic", the name of a single one, or "3 topics"
  - the order: "shuffled" or "in course order"
  - the number: "all questions" or "at most 20 questions"
- **It is HTML's own `<details>`,** so the keyboard and screen readers work without extra code. Enter and Space on its line open and close it, and don't start the quiz: a control with the focus keeps its own keys (5M). With nothing focused, Enter still starts the quiz.
- **It is closed on every visit.** The page doesn't remember the choices either (5C). After a look at Exam Mode it is still open, just as the choices are still there (5D).
- **Exam Mode has no options,** so it has no panel.

A prototype showed three traps, in Chromium, Firefox and WebKit (Safari's engine):
- **A number the browser refuses, such as 0, makes "Start quiz" do nothing** once the panel is closed. The browser can't point at a field that isn't on screen, so there is no quiz and no message. The field's `invalid` event must therefore open the panel. It must do so at once, with `flushSync`, because the browser looks for the field right after the event. WebKit also needs `focus()` on the field, or it opens the panel but doesn't say what is wrong.
- **On a phone, opening the panel seems to do nothing.** The options appear behind the last row, which sticks to the bottom of the window. At 375 × 667 px, only the word "Order" showed. So if the last row covers any of the first group, scroll the panel up to the banner. Don't scroll in any other case. In a larger window, the line would move away from the mouse. And the browser can open the panel by itself, for example when Ctrl+F finds a topic, which must then stay in view.
- **The unit tests can't see that the panel is closed.** jsdom doesn't hide its content from `getByRole`, so all of today's tests pass with a closed panel. Only `toBeVisible()` knows the difference.

## Steps
1. In `configure_quiz/logic.ts`, add `describeSettings(settings: PracticeSettings): string`, which gives the line's text.
2. In `ConfigureQuizPage.tsx`:
   - Put the order, the number and the topics into `<details className="practice-options">`. Its `<summary>` is `<strong>Practice options</strong>: ` and the text from `describeSettings`.
   - Keep whether it is open in the state of `QuizSetup`, with `open` and `onToggle`.
   - Open it in the number field's `onInvalid`, and scroll in `onToggle`, both as described above.
3. In `global.css`, give the panel a thin border. Its line gets the `scroll-margin` that the inputs have, so that neither the banner nor the last row covers it when it has the focus.
4. Unit tests:
   - `describeSettings`: no topic, one, several, both orders, no number, 1 and more.
   - The page: closed at first, with the right line. The line follows the choices. A refused number opens the panel and starts nothing. After a look at Exam Mode, the panel is still open.
   - Tests that use the options open the panel first, as a visitor must.
5. In `e2e/quiz.spec.ts`, add a test at the size of a phone, where the CSS and the browser's own checks count: the options are hidden at first, opening the panel shows the first group above the last row, and a refused number opens it again and gets the focus. Press Enter for that one, because only then does the test fail without `flushSync`.
6. In plan/spec/quiz-modes.md, describe the panel under "Practice Mode".
7. Update the plans that build on this: 5K and 5I put their options into the panel and into its line, and 5J opens the panel before it uses a filter.

## Out of scope
- Filtering by tag (5K), and flagged or missed questions (5I)
- Remembering the choices, or the open panel, for the next visit
- A button that resets the options
- The rest of the start page. On a phone, the title fills a third of the first screen, so the panel only comes into view after some scrolling. The visual design is an open question in plan/spec/scope.md.

## Done when
- `make check` and `make e2e` pass.
- In a browser, with the real questions: at 1280 × 800 px, the start page doesn't scroll, and shows no controls but the disclaimer's button, the two modes, the panel's line and "Start quiz".
- With "MCP" and at most 5 chosen and the panel closed again, the line says "MCP, shuffled, at most 5 questions", and the quiz has 5 questions.
- In Chromium, Firefox and WebKit: with 0 as the number and the panel closed, both "Start quiz" and Enter open the panel and go to the field.
- At 320 × 568 and 375 × 667 px, opening the panel shows its first group. With Tab and Shift+Tab, the control that has the focus is never under the banner or the last row, and nothing scrolls sideways.
- Landing and pressing Enter still starts a quiz of every question.
- The owner has looked at it, on a wide window and a narrow one. Stop the servers you started.

## Completion notes
- Names: `describeSettings` in `configure_quiz/logic.ts`, and `toggleOptions` and `showRefusedNumber` in `QuizSetup`.
- With the real questions at 1280 × 800 px, the page fits in the window and has 5 controls instead of 18. At 375 × 667 px it is 802 px tall instead of 1436, and opening the panel shows 393 px of options. Without the scrolling it was 41.
- Checked in Chromium, Firefox and WebKit, also with the production build: both ways to start with a refused number, the keys on the panel's line, and a jump to the last topic, which opens the panel like Ctrl+F does. At 320 × 568 and at 375 × 667 px, none of 88 Tab stops was covered.
- `toggleOptions` doesn't scroll when Practice Mode comes back after Exam Mode with its panel open. Without that check, the page jumped by 350 to 450 px on phones, away from the modes.
- Ten mistakes made on purpose, each in its own copy of the app, all failed a test. The one that no test can see is leaving out `focus()`, because only WebKit needs it and the end-to-end tests run in Chromium.
- A trap for checks like these: a copy of the app with a link to this `node_modules` shares Vite's cache with it. `flushSync` then did nothing on the dev server, most likely because it had loaded `react-dom` twice. Give each copy its own `cacheDir`.
- For 5K, 5I and 5J: their files now say how to use the panel.
- The owner approved it.
