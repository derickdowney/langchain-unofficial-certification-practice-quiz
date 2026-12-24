# 5AI: Show progress over time

**Needs:** 5G, 5I, 5AC
**Implements:** plan/spec/history.md, plan/spec/quiz-modes.md (the keys), plan/spec/design.md
**Who:** agent; the owner looks at the result

## Goal
A new page, "Your progress", shows visitors how they get better. One chart shows how many of the questions they know, and another one the score of each quiz. A slider goes back to any quiz, and shows how things were right after it. The owner asked for this on 2026-12-23, as a dashboard to explore. 5AJ adds the topics and each single question.

## Read first
- Completion notes of 5G, 5I and 5AC
- `frontend/src/features/view_history/`, `frontend/src/shared/attempts/`, `missedQuestions` in `frontend/src/features/configure_quiz/logic.ts`, and `frontend/src/shared/ui/useShortcuts.ts`

## Decisions
The owner can change any of these. They were tried in a throwaway drawing, in Chromium only, with the 194 real questions and 35 made-up quizzes.

- **What counts is how many questions the visitor knows.** A question is known if the latest answer to it was right, in any finished quiz of either mode. That's the opposite of "missed" (5I), so every question is known, missed, or not asked yet. The scores alone don't show progress, because they jump up and down with the topics of each quiz.
- **Nothing new is stored.** Everything follows from `useAttempts()` and `useQuestionBank()`, by the questions' IDs. So quizzes from before this task count, the page works offline, "Clear history" empties it, and signed-in visitors get it with 6G.
- **The questions are the ones that the bank has now,** also for the past. A retired one doesn't count, and a new one was "not asked yet" in every earlier step.
- **One step per quiz, not per day.** Otherwise five quizzes in one evening, and then none for two weeks, would all be in one corner.
- **The first step is "before the first quiz",** with nothing known. Without it, the first chart is empty after a single quiz.
- **No library.** Two simple shapes in SVG don't need one, and the site loads nothing extra (design.md).

### The page, from top to bottom
1. The heading "Your progress", which gets the focus, and `1` "Back to the start".
2. "You know 173 of 194 questions", and below it "✓ 173 right last time", "✗ 21 wrong last time" and "0 not asked yet". For an earlier step, it's "You knew".
3. **The first chart:** the known questions as a green area from the bottom, with a solid line on top. The missed ones are stacked on it, with a dashed line on top. A thin line above both, with its number, stands for all questions.
4. **The second chart:** each quiz as a dot, between 0% and 100%. An exam is a filled dot, and a practice quiz a hollow one. One short line says so.
5. **The slider,** an `<input type="range">` with the dates of the first and the last quiz below its ends. It chooses the step for the numbers and for both charts, where a thin upright line marks it. At first it's at the latest quiz.
6. The chosen quiz, as a link to its results (`/history/:id`): `2` "Practice quiz: MCP", its score, and its date.

### Traps
- **Green and red can't be the only difference.** Side by side, the site's `--right` and `--wrong` look almost the same to people with red-green color blindness (a difference of 3.9 in the light theme and 1.9 in the dark one, where 8 is the least that works). That's why one line is solid and the other dashed, and why the numbers have ✓ and ✗.
- **A click or a drag on a chart chooses a step, but hovering only shows it** until the mouse leaves the chart. If hovering chose, the mouse would choose other quizzes on its way down to the link. On a phone, a drag up or down must still scroll the page (`touch-action: pan-y`).
- **While a slider has the focus, the number keys do nothing.** `TYPED_IN` in `useShortcuts.ts` takes it for a text field. Add `[type=range]` to its exceptions, and let a focused slider keep ← and →, as `pre` does.
- **The slider's thumb must be right below the upright line.** A thumb stops half its width before each end. So inset the charts by that half, and set the thumb's size in the CSS, because each browser has its own (`::-webkit-slider-thumb`, `::-moz-range-thumb`).
- **The charts can stretch without measuring the page:** an inner `<svg viewBox="0 0 100 194" preserveAspectRatio="none">` fits any width, and `vector-effect="non-scaling-stroke"` keeps its lines thin. Dots would become ellipses in there. Put them outside of it, with `cx` in percent.
- **Screen readers get everything from the slider.** Its `aria-valuetext` says the quiz, its date and score, and the three numbers. The charts themselves are `aria-hidden`.
- **Don't load the page with React Router's `lazy`.** After a deploy, the server only has the new build's files (`backend/hosts/web.py`), so the link would fail in a tab from before.

### The way there
"Your progress" is on the start page, in the same line as "Your history" and after it, with the next number. So the history keeps its key. Like the history, it's only there once a quiz is finished. With two unfinished quizzes and the practice options open, it would be the tenth control with a number. Then it has none.

## Steps
1. Move `percent` from `review_results/logic.ts` to `shared/grading.ts`, and use it in `view_history/logic.ts` and `TakeQuizPage.tsx` too, which repeat it. Move `describeAttempt` and its tests from `view_history/logic.ts` to `shared/attempts/describe.ts`: every page must call a quiz the same.
2. Create `src/features/view_progress/`:
   - `logic.ts`: `knownOverTime(questions, attempts)` gives the steps from the oldest to the latest, each with its attempt (`null` for the first step) and the numbers of known and missed questions. `useAttempts` gives the newest attempt first.
   - `ProgressPage.tsx` and `ProgressCharts.tsx`. Without a finished quiz, the page only has its heading, the way back and "Your history is empty.". While there is no question bank, it says the same as the start page, with "Try again" after an error.
3. Add the route `/progress` to `routes.tsx`, and the link to `ConfigureQuizPage.tsx`.
4. Change `useShortcuts.ts` as described above.
5. Style it in `global.css`, with the colors that are there.
6. Unit tests:
   - `knownOverTime`: a right answer after a wrong one and the other way round, a retired question, a new question, one quiz, and no quiz.
   - The page: the slider, a click on a chart, the keys, and the page without quizzes, offline, and without a bank.
   - `useShortcuts`: the number keys and the arrows while a slider has the focus.
7. In `e2e/`, after a finished quiz, open the page with its key. Its number of missed questions is the same as in "Only the ones I got wrong" on the start page.
8. Update the specs: history.md (the page, and that nothing is stored for it), quiz-modes.md (the list of keys), design.md (the charts), glossary.md ("Known question") and architecture.md (the slice).

## Out of scope
- One topic, and each single question (5AJ)
- History from the visitor's account: once `useAttempts()` gives it, this page shows it (6G)
- Goals, streaks and reminders
- A span for opening the page. The history has none either.

## Done when
- `make check` and `make e2e` pass.
- With some dozens of made-up quizzes in a browser, written to the store `attempts` by a throwaway script outside the repo, the numbers at the first, a middle and the last step are the ones that the script counts itself.
- With 1, 3 and 200 quizzes, in windows of 320, 390 and 720 px and in both themes, nothing scrolls sideways, and the slider's thumb is right below the upright line at the first, a middle and the last step. Look at it in Chromium, Firefox and WebKit.
- With the keyboard alone: Tab reaches the slider, the arrows, Home and End move it, and 1 and 2 still work while it has the focus.
- The start page looks the same as before until a quiz is finished.
- The owner has seen it.

## Completion notes
- Names as in the steps. `knownOverTime` gives a list of `Step`s: `{ attempt, known, missed, unasked }`. `describeAttempt` now also gives `title`, e.g. "Practice quiz: MCP". `FinishedAt.tsx` moved to `shared/attempts/` as well, because three pages use it now.
- **A click on a chart also gives the slider the focus.** With many quizzes, a click is easily one off, and ← and → then go on from there. In Firefox, Tab would otherwise start again at the top of the page.
- **The slider has no key of its own.** Tab or a click on a chart reaches it. The owner was asked whether ← and → should work right away, and said no.
- Decided while looking at it:
  - A piece of each line, solid or dashed, comes after its number, and says which line is which.
  - The first chart is 144 px high. So the slider is still in the window of an iPhone 15 when the page opens, and just below it on an iPhone SE.
  - With 60 quizzes or more, the dots are smaller.
  - Two fingers can zoom in on the charts (`pinch-zoom`).
- **Known limit:** after the link to a quiz and the browser's Back button, the slider is at the latest quiz again.
- **The ✕ next to an unfinished quiz now asks "Are you sure you want to delete this quiz?"** instead of "… your progress?". That sounded as if it deleted everything on the new page. The owner chose the new words.
- For 5AJ: `chosen` in `ProgressPage.tsx` is a place in the steps. Another topic has other steps, so it must start again at the latest one.
- Compared with the version before, in Chromium, Firefox and WebKit, at 320, 390 and 720 px and in both themes: the start page, the history and its quizzes look the same, apart from the new link.
- Everything under *Done when* was tried in the three engines, with made-up quizzes for the 194 real questions. So were the mouse, a drag beyond the ends of the charts, and the page while the API is down. A finger was only tried in Chromium (tap, swipe, zoom) and WebKit (tap).
- With 200 quizzes, a step of the slider takes about 8 ms, and 50 ms on a CPU six times slower, even in Vite's development build.
- The unit tests catch 40 of 41 deliberate mistakes. The last one makes no difference to a visitor.
- Checked in Playwright's builds of the three engines, not on an iPhone or with a screen reader.
