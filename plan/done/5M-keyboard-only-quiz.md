# 5M: Take a quiz with the keyboard alone

**Needs:** 3H, 3J
**Implements:** plan/spec/quiz-modes.md ("Both modes", "Answering"), plan/spec/question-bank.md (the number of choices)
**Who:** agent, with one step for the owner

## Goal
Someone who lands on the site can take a whole quiz without touching the mouse, with as few keys as possible. Enter accepts the disclaimer and Enter starts the quiz. A choice's number answers, and Enter or Space moves on. A first visit is then 2 keys to the first question, a later visit 1, and a single choice question 2. Today each choice has to be reached with Tab and the arrow keys first. Each choice shows its number, so nobody has to guess the keys.

## Read first
- Completion notes of 3E, 3H, 3I and 3J
- `frontend/src/features/take_quiz/`: `QuestionCard.tsx`, `TakeQuizPage.tsx`, `TakeQuizPage.test.tsx`, `logic.ts`, `logic.test.ts`
- `frontend/src/features/home/HomePage.tsx` and `HomePage.test.tsx`, `frontend/e2e/quiz.spec.ts`
- `backend/features/import_questions/handler.py` (`CHOICE_LIMITS`) and `test_handler.py`

## Today's behavior
Measured in headless Chromium against the dev servers when this file was written:
- The disclaimer dialog's "I understand" button has the focus when the dialog opens, so Enter accepts it. The focus then goes to `document.body`, where Enter does nothing yet.
- Each new question focuses its heading. After an answer, `QuestionCard` focuses its Submit / Next question / See results button, so Enter or Space on it already moves on.
- The focus also ends up on `document.body` when someone lands on `/quiz` on a first visit, because the heading can't take the focus behind the dialog. The same happens after a click on empty space. Closing the disclaimer reopened from the banner returns the focus to the banner's "Read the disclaimer" button.
- Number keys do nothing. Enter on a ticked checkbox doesn't submit.

## Decisions
| Key | When | What it does |
|---|---|---|
| Enter or Space | home page, once the questions are ready | starts the quiz, as "Start quiz" does |
| 1 to 9 | a question not answered yet | single choice and true/false: answers with that choice, as a click would. Multiple select: ticks it, or unticks it |
| Enter | multiple select, not answered yet, at least one choice ticked | submits |
| Enter or Space | an answered question | goes to the next question, or to the results after the last one |

- **At most 9 choices, so 1 to 9 reach every one (the owner's decision).** Multiple select goes from 4–10 choices to 4–9. Single choice has 4, true/false 2. Nothing breaks: `import-questions --check` passed on `content/` and on `frontend/e2e/content/` with the limit set to 9. The live bank's largest question has 5 choices.
- **Where the keys work.** On the quiz page: while the focus is inside the question card, or on nothing (`document.body`, the cases above). On the home page: while the focus is on nothing. Never while the focus is in a dialog, so the Enter that accepts the disclaimer doesn't also start the quiz. Never in a text field, or on a control elsewhere, such as the banner's button. Speech input can set off single-key shortcuts by accident, so WCAG 2.1.4 asks that they only work while their part of the page has the focus. Allowing `document.body` as well saves the Tab that would otherwise follow the disclaimer.
- **A focused button or link keeps its own Enter and Space.** On a choice that means picking it, as 3J made it. On "Next question" it means moving on. A focused checkbox keeps Space for ticking. Enter has no meaning of its own on a checkbox, so there it submits. Without this rule, one key could act twice, for example skipping two questions.
- **Ignored:**
  - keys held with Shift, Ctrl, Alt (Option) or Cmd, so browser shortcuts such as Cmd+1 keep working
  - repeats from a held key (`event.repeat`)
  - keys typed during IME composition (`event.isComposing`)
  - a number with no choice, such as 5 on a question with 4
- **Reading the number:** take `event.key` if it's 1 to 9, otherwise `event.code` `Digit1`–`Digit9` or `Numpad1`–`Numpad9`. On French AZERTY keyboards, the top row types symbols without Shift, so `event.key` alone would miss those keys.
- **Showing the keys:**
  - Each choice starts with its number, in a `<kbd aria-hidden="true">`. The choice gets `aria-keyshortcuts` with the same number, on its `<button>` or on its checkbox `<input>`.
  - The accessible names stay as they are, which the tests rely on: they find choices by exact name, e.g. `{ name: "Blue", exact: true }`.
  - The Submit / Next button gets `aria-keyshortcuts="Enter"`.
  - The home page gets one line under "Start quiz": "Press Enter to start. Then answer with a choice's number, and press Enter for the next question." It's hidden where the main pointer is a finger (`@media (pointer: coarse)`), which usually means no keyboard. The numbers stay everywhere.
- **The results page ignores keys,** so an Enter pressed quickly after the last question can't skip past the results. Its "Back to the start" link is one Tab away from the focused heading.
- **No new telemetry:** an answer given with a key records the same `quiz.answer` as a click.

## Steps
1. In `take_quiz/logic.ts`, add a pure function that turns a key press into an action, so that the rules are unit-tested without React. It takes three things:
   - the key: `key`, `code`, the four modifiers, `repeat`, `isComposing`
   - what has the focus: a button or link, a checkbox, or something else
   - the question: its type, number of choices, whether it's answered, how many choices are ticked

   It returns pick N, toggle N, submit, next or nothing. Cover every row and rule above in `logic.test.ts`.
2. In `QuestionCard.tsx`, add a `keydown` listener on `window`, added in an effect and removed on unmount, so that it also works when the focus is on `document.body`.
   - It checks where the focus is (see "Where the keys work"), calls the function, and acts through the existing `onAnswer`, `tick` and `onNext`. It must see the current state: re-add it when that changes.
   - Call `preventDefault()` whenever it acts, so Space doesn't also scroll the page and Enter can't also submit the form.
   - Add the numbers and the `aria-keyshortcuts` attributes. Style the numbers in `global.css`.
3. In `HomePage.tsx`, once the questions are ready, Enter or Space starts the quiz (`useNavigate`), under the same rules. Add the hint line. Both slices need the same focus check: repeat those few lines rather than share them (CONVENTIONS.md, rule 5).
4. Set `CHOICE_LIMITS` in `backend/features/import_questions/handler.py` to `"multiple_select": (4, 9)`. The test in `test_handler.py` that expects "4 to 10 answers in all, but has 11" uses 10 answers now. Change the limit in `content/README.md` ("Select all that apply" has 4 to 9) and in plan/spec/question-bank.md ("4 to 9 choices").
5. Unit tests, with user-event (`user.keyboard("1")`, `"{Enter}"`, `" "`, `"{Control>}1{/Control}"`, `"{1>3/}"` for a held key). With `Math.random` at 0, the sky question shows Blue, Green, Pink, Red.
   - In `TakeQuizPage.test.tsx`:
     - "1" answers with Blue, and then Enter, and on the next question Space, moves on
     - "5" does nothing
     - number keys tick and untick in multiple select. Enter with nothing ticked does nothing, and then it submits
     - Enter on the focused "Next question" moves exactly one question
     - Ctrl, Cmd, Alt and Shift with a number do nothing, and neither does a held key
     - a number typed on a button outside the card (render one next to the page) does nothing
   - In `HomePage.test.tsx`: Enter starts the quiz only once the questions are ready. Give the `MemoryRouter` a `/quiz` route that shows something to check.
6. In `frontend/e2e/quiz.spec.ts`, add a test that never clicks:
   - It starts on `/` in a clean browser. Enter accepts the disclaimer, and Enter starts the quiz.
   - Each picked choice's key is read from its `aria-keyshortcuts`, and the test checks that its visible number matches.
   - It presses those keys, then Enter to submit in multiple select, then Enter or Space (alternating) to move on.
   - It ends on the same results as the first test (80%), which stays unchanged.
7. Update the docs:
   - In plan/spec/quiz-modes.md, the keyboard bullet under "Both modes" gets the details above: Enter starts the quiz, numbers tick in multiple select and Enter submits, and moving on works "once a question is answered" rather than "once the answer is shown", because Exam Mode shows no answers. "Answering" keeps its arrow keys.
   - In plan/CONVENTIONS.md, under "Frontend": a quiz can be taken with the keyboard alone (5M). New screens keep it that way: their main action works with Enter, and new keys follow 5M's rules (no modifiers, not in dialogs or text fields, and buttons keep their own keys).
8. **Owner:** start `make dev-backend` and `make dev-frontend` in the background. The owner takes a whole quiz at http://localhost:5173 with the keyboard alone, in a private window so that the disclaimer shows. Stop both servers afterwards.

## Out of scope
- Saving a quiz in progress across a reload (5A)
- The setup screen's controls (5C) and a key for flagging (5H), which follow the rule in CONVENTIONS.md
- Keys on the results page (see "Decisions")

## Done when
- `make check` and `make e2e` pass. The new end-to-end test makes no clicks.
- `make check-content` passes, and a test shows that a multiple select question with 10 choices fails with "4 to 9 answers in all".
- In headless Chrome emulating a phone (Playwright's `devices["Pixel 7"]`), the hint line is hidden and the numbers show. On a desktop page, both show.
- The owner took a whole quiz with the keyboard alone: 2 keys from landing to the first question on a first visit, then a number and Enter for each single choice question.

## Completion notes
- The rules are in `actionForKey(press, focused, card)` in `take_quiz/logic.ts`, with the types `KeyPress`, `Focused`, `CardState` and `KeyAction`. `focusedHere` in `QuestionCard.tsx` decides where the keys work. The start page's keys live in `ReadyToStart` in `HomePage.tsx`, which only exists once the questions are ready, so a key pressed while they load does nothing.
- Both listeners use React's `useEffectEvent`, so each is added once and still sees the current state. Step 2 said to re-add the listener whenever the state changes.
- `preventDefault()` is essential. Checked in Chromium: without it, the Enter that submits a multiple select answer also presses "Next question", because React has moved the focus there before the browser is done with the key, and the feedback is skipped. The test "on a focused checkbox, Space ticks it and Enter submits once" fails without it.
- Unlike "Today's behavior": Chrome does submit a form on Enter in a checkbox. The earlier measurement had nothing ticked, so Submit was disabled. user-event does the same in tests.
- Unlike the decisions, `event.code` counts only for `Digit1`–`Digit9`, not `Numpad1`–`Numpad9`. With Num Lock off, the keypad's keys are arrows (Numpad2 is ArrowDown), which 3J uses between choices. With it on, `event.key` already gives the digit.
- Stricter than the decisions: the keys do nothing while any dialog is open (`dialog[open]`), wherever the focus is. After a click on the disclaimer's text, Chromium puts the focus on the `<dialog>` itself.
- After the disclaimer is reopened from the banner and closed, the focus is back on the banner's button, so the number keys wait for one Tab.
- `.choice-marks` now wraps whole marks: the number and the checkbox leave too little room at 320 px for "Correct answer" and "Your answer" side by side.
- Measured in Chromium against the dev servers:
  - From landing to question 1: 2 keys on a first visit.
  - Then 2 keys for each single choice or true/false question, and 3 for each multiple select.
  - The 10 placeholder questions took 25 keys.
  - With `devices["Pixel 7"]` the hint is hidden and the numbers show. On a desktop page, both show.
- The backend test with 10 valid choices became `test_multiple_select_takes_4_to_9_answers`, with 8 right and 1 wrong. `grading-cases.json` keeps its two ten-choice cases, because grading has no limit of its own.
- For 5C: the setup screen replaces `HomePage`, so it must keep Enter starting the quiz while nothing has the focus, and keep the hint (CONVENTIONS.md, "Frontend"). For 5D: the same keys work in Exam Mode, since moving on only needs an answer. For 5H: a flag key can't be a digit or Enter, and follows the same rules.
- The owner took a whole quiz on the dev servers with the keyboard alone, starting in a private window so the disclaimer showed, and it worked.
