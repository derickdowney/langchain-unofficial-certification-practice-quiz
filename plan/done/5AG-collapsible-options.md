# 5AG: Practice options that open and close

**Needs:** 5K, 5O, 5AF
**Implements:** plan/spec/quiz-modes.md, plan/spec/design.md
**Who:** agent; the owner looks at the result

## Goal
Each section in "Practice options" opens and closes, like the topics in "Review Results". The owner asked for this on 2026-12-23: everything is open at first, visitors close what they don't need, and there is the same "Collapse all" and "Expand all" button. With 12 tags and 13 topics, the page with the open panel is more than two windows long on a phone, and each new topic of the course makes it longer.

## Read first
- Completion notes of 5K, 5O and 5AF
- `frontend/src/features/configure_quiz/`, `frontend/src/features/review_results/ReviewResults.tsx` and `frontend/src/shared/ui/useShortcuts.ts`

## Decisions
- **"Limit", "Order", "Tags" and "Topics" are the sections,** with bold lines and a triangle as in "Review Results".
- **"Limit" holds "How many questions at most?".** At first that was above the sections, and always in view. The owner asked for a section of its own after trying it.
- **A topic with subtopics closes too,** by a triangle in front of its checkbox. The triangle never ticks, and a tick never closes: in one shared line, a click would do both.
- **"Only the ones I got wrong" stays in view, above the sections,** where "Review Results" has its checkbox too. It's only there after a wrong answer.
- **A closed section says what is chosen in it,** such as "Tags: 2 chosen". The panel's own line does so only while the panel is closed. When it's open, the choices are right below, and its end has the button.
- **"Collapse all" closes the four sections** and leaves the topics inside as they are. "Expand all" opens the topics too. Both are kept while the panel is closed or Exam Mode is chosen, and a new visit starts with everything open.
- **The button's key is the one after the panel's,** and only while the panel is open. "Your history" then has the next one, because the numbers count from the top.

## Steps
1. Add `OptionSection.tsx`, and use it in `ConfigureQuizPage.tsx`, with the button and the state of what is closed. Give the topics in `TopicPicker.tsx` their triangle.
2. In `useShortcuts.ts`, a key must not press what a closed panel hides, and a click with the mouse must not leave the focus on the new lines or the button. Otherwise the next Enter would press them again instead of "Start quiz". Such a click also ends typing in the number.
3. Style them in `global.css`.
4. Unit tests, and the end-to-end tests that use the options.
5. Update plan/spec/quiz-modes.md and plan/spec/design.md.

## Out of scope
- Remembering what a visitor has closed, or chosen, for their next visit

## Done when
- `make check` and `make e2e` pass.
- With the real questions, in Chromium, Firefox and WebKit: the same choices give the same quiz as before, whatever is open or closed, and all other pages look the same.
- What opens is in view, and not behind the "Start quiz" row.
- The owner has seen it.

## Completion notes
- **On one screen:** in an iPhone-sized window (393 × 659 px), the start page with the open panel is 1,543 px long (1,559 before), and collapsed it's 703. Then all options, "Start quiz" and the link to the history are in view.
- **When a topic opens, the page scrolls to its whole `li`,** because its own line is above its `<details>`. On a small phone, that line would otherwise end up behind the banner.
- **The button is 32 px high here, and 40 in the results,** as high as the line that it's in. With 40 px, "Practice options" would jump by 4 px each time it opens.
- **In very narrow windows the button covered the title next to it,** also in "Review Results" since 5AF: below about 370 px with keys, as on a computer zoomed to 400%, and below about 300 px on a phone. Both titles now go on in the next line.
- **A number that the browser refuses opens what is around it,** the panel and "Limit". Otherwise "Start quiz" would do nothing, without a word. It opens the `<details>` themselves and not the state, which only follows a moment later: an Enter right after closing the panel did nothing.
- **A click on a line or a button ends typing** (`leaveFocus` in `useShortcuts.ts`). Before, after typing 5 and clicking "Tags", the key 4 made it 54 instead of pressing "Collapse all". The theme button had the same fault.
- **When the panel opens, the group around all options gets the focus,** so that Tab goes to the first one, whether that is the checkbox or "Limit".
- **The hint above the topics is one word shorter,** so that it still fits on one line on a phone.
- Compared with the version before, in Chromium, Firefox and WebKit: after 168 random choices per browser, with sections opening and closing in between, the number of questions, the panel's line and the saved quiz were the same. In 720 random presses per browser, what was on the screen was always what a simple model expected.
- What opens was in view from every starting position, in windows from 320 × 568 to 1280 × 800 px. The page moved only when it had to, and closing moved nothing.
- The unit tests catch 36 of 36 deliberate mistakes, and the end-to-end tests 11 of 11. The end-to-end test of the hidden options now has a window of 320 × 480 px. In a higher one, nothing would be covered, and it proved nothing about the scrolling.
- Checked in Playwright's builds of the three engines, not on an iPhone or with a screen reader.
