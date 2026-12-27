# 5AC: Clear the history

**Needs:** 5G, 5I, 5X
**Implements:** plan/spec/history.md, plan/spec/quiz-modes.md (the keys), plan/spec/design.md (the history)
**Who:** agent; the owner looks at the result

## Goal
A button on the history page deletes every finished quiz. The owner asked for it on 2026-12-23.

## Read first
- Completion notes of 5G, 5I and 5X
- `frontend/src/features/view_history/`, `frontend/src/shared/attempts/`, `frontend/src/features/take_quiz/useSavedQuiz.ts` and `ContinueQuiz.tsx`

## Decisions
- **The button is at the top right, next to "Back to the start".** It's on the screen however long the list is, so nobody has to scroll for it on a phone. The other place that was drawn, next to the note at the end, is off the screen from about seven quizzes on.
- **It asks first,** in the same way as before an unfinished quiz is deleted (5X): 1 "No, keep it", 2 "Yes, clear it", and Enter and Esc keep it. The question says how many quizzes there are, and that the history also remembers which questions were wrong, because "Only the ones I got wrong" (5I) starts over too.
- **Its key is always 9,** and the quizzes have 2 to 8, so the newest seven instead of eight. Counted from the top it would be 2, but 2 also means "Yes, clear it", so pressing it twice by mistake would delete everything. A number that depends on the length of the list could have opened a quiz the day before.
- **Everything about finished quizzes goes:** the attempts, the questions they asked, and the last quiz of each mode if it's finished. That one still has its results at its own address, where the browser's Back button would lead.
- **An unfinished quiz stays.** It isn't in the history, and has its own ✕.
- **The page stays open and says "Your history is empty."** The old words, "You haven't finished a quiz yet.", would be wrong after clearing.

## Steps
1. `clearAttempts()` in `shared/attempts/store.ts` empties `attempts` and `revisions` in one transaction. `useClearAttempts()` in `useAttempts.ts` also makes the page read again, so it shows what is really left.
2. `useDeleteFinishedQuizzes()` in `take_quiz/useSavedQuiz.ts` deletes the last quiz of each mode, if it's finished. `app/HistoryRoute.tsx` passes it to the history, because the quiz is another slice.
3. `view_history/ClearHistory.tsx` has the button and its question. `HistoryPage.tsx` shows it while there is a finished quiz.
4. Test all of it, with one end-to-end test that also goes back to the results.
5. Update plan/spec/history.md, plan/spec/quiz-modes.md, plan/spec/design.md, plan/spec/architecture.md, and 6F and 6G in the index.

## Out of scope
- Deleting single quizzes from the history
- The history on the server (6F, 6G)

## Done when
- `make check` and `make e2e` pass.
- In a browser: after "Yes, clear it", the list is empty, also after a reload. The start page has no "Your history" and no "Only the ones I got wrong". An unfinished quiz is still there. The browser's Back button leads to no results.
- The owner has seen it.

## Completion notes
- Names as in the steps.
- **Fixed on the way: a key could press a button in a closed dialog.** `useShortcuts` takes the first control with the key, and a closed dialog is part of the page too. This one comes before the list, so 2 cleared the history without asking, instead of opening the newest quiz. Now the controls of a closed dialog never count. The live site didn't have the problem: on the start page, the controls on screen come before their dialogs.
- The question is a copy of the one in `ContinueQuiz`, with other words. CONVENTIONS.md wants three users before something moves to `shared/`.
- If the browser doesn't delete the history, the list comes back, because the page reads it again. There is no message.
- With 200 exams in the history, clearing takes about 20 ms.
- Compared with the version before, in Chromium, Firefox and WebKit, on a phone and a computer and in both themes: the list hasn't moved, and every other screen looks the same. The button and its question fit in every window from 320 × 568 px, and from 568 × 320 px on a phone held sideways.
- Two tabs were tried: the other one shows the empty history once the visitor comes back to it. A quiz that is finished there afterwards is the first one in the new history.
- The unit tests catch 20 of 20 deliberate mistakes.
- Checked in Playwright's builds of the three engines, not on an iPhone or with a screen reader.
