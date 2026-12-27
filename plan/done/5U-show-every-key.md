# 5U: Give every control of the quiz a key, and show it

**Needs:** 5M, 5O, 5T
**Implements:** plan/spec/quiz-modes.md, plan/spec/design.md
**Who:** agent; the owner reviews the change

## Goal
The owner wants the quiz to be "extremely, obviously, keyboard input driven". So far only the choices of a question show their keys, and some controls have none. Afterwards every control of the quiz has a key and shows it next to its name, such as ↵ on "Start quiz".

## Read first
- Completion notes of 5M, 5O and 5T
- plan/spec/quiz-modes.md ("Both modes") and plan/spec/design.md
- `QuestionCard.tsx` and `logic.ts` in `frontend/src/features/take_quiz/`, and `ConfigureQuizPage.tsx`: each listens to keys by itself

## Decisions
- **Two kinds of keys, on every screen:** a number chooses what it's next to, counted from the top, and Enter goes on. A third kind, such as Esc for "back", would need explaining, and browsers use Esc themselves.

  | Screen | Numbers | Enter |
  |---|---|---|
  | Disclaimer | | I understand |
  | Start page | The unfinished quizzes, the two modes, "Practice options" | Start quiz, or Try again |
  | Question | The choices | Submit, Next question, See results |
  | Results | Back to the start; after an exam also "Only show the ones I got wrong" | nothing |

- **Enter still does nothing on the results** (decided in 5M): one press too many would skip them.
- **One mechanism:** a control names its keys in `aria-keyshortcuts` and shows the first one with `<KeyCap>`. One listener for the whole site, `useShortcuts`, clicks that control. So a key can't do anything that the screen doesn't show, except Space, which works as before.
- **Not everything gets a key.** "Details", the footer and the theme button are about the site. The single practice options are too many for numbers, and Tab and the arrow keys reach them.
- **The keys are hidden on touch screens,** except the numbers of the choices, which look as before there.
- **One line explains them,** right under the site's name: "No mouse needed: press a number to choose, and Enter ↵ to go on."
- **"You have an unfinished practice quiz." is gone.** The link says it all: "Continue the practice quiz at question 3 of 164".

## Steps
1. Add `KeyCap.tsx` and `useShortcuts.ts` to `src/shared/ui/`, and install the listener in `App.tsx`.
2. Replace the key code in `QuestionCard.tsx`, `logic.ts` and `ConfigureQuizPage.tsx` with keys on their controls.
3. Add keys to the disclaimer, the links to unfinished quizzes (`SetupRoute.tsx` numbers them, and tells the page its first free number), "Try again" and the results. The settings wait until the unfinished quizzes are read, or their numbers would change at once.
4. Move the unit tests of the key rules to `useShortcuts.test.tsx`.
5. In the end-to-end tests, press the key that each control shows, in both modes. Test the options by keyboard, keys after a click with the mouse, and a phone.
6. Update plan/spec/quiz-modes.md, plan/spec/design.md and plan/CONVENTIONS.md.

## Out of scope
- Keys for screens that don't exist yet, such as the history (5G) and flags (5H). plan/CONVENTIONS.md says how to add them.

## Done when
- `make check` and `make e2e` pass.
- In Chromium, Firefox and WebKit:
  - every control of the quiz shows its key, and the key does what a click does
  - after a click with the mouse, the next key does what the screen says
  - whatever a key does is in view, also in a low window
- On a touch screen, no key is visible except the numbers of the choices.

## Completion notes
- **A click with the mouse no longer misleads Enter.** On the live site, a click on "Details", the practice options or a footer link kept the focus, so the next Enter pressed that again, or nothing. `useShortcuts` now stops these from taking the focus. It leaves the quiz's own controls alone: they pass the focus on, and stopping them too made a focus ring appear on "Next question" for visitors with a mouse.
- **Opening the options gives the focus to their first group** if nothing has it, so that Tab goes on from there. Giving it to the line and taking it away again did that only in Chromium.
- **A pressed control is scrolled into view.** Without that, 2 at the end of an exam's long list changed the list, with the checkbox far off the screen.
- **The settings wait until the unfinished quizzes are read.** Otherwise their numbers changed from 1 and 2 to 2 and 3 in some page loads. This also closes a gap in the live version: pressed in that moment, "Start quiz" replaced an unfinished quiz without asking.
- In the browser's traces, a key now shows up as a click on its control, because that's what it does.
- On a touch screen, 24 screens were compared with the live version in Chromium and WebKit: they differ only in the sentence that is gone, and by 4 px of scrolling after an answer.
- The download grows by about 0.2 kB.
- The end-to-end tests fail without each of these: the mouse rule, the scrolling, the focus on the options, and the hidden keys on touch screens. The unit tests fail without each rule of the listener.
- Checked in Playwright's builds of the three engines, not on an iPhone or with a screen reader.
