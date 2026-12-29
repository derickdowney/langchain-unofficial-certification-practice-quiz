# 6G: Keep a signed-in user's quizzes in their account

**Needs:** 6D, 6F, 5G, 5I, 5AC
**Implements:** plan/spec/history.md
**Who:** agent; the owner looks at the result
**Status:** outline

## Goal
Each answer of a signed-in user is saved to their account. Everything that comes from the history comes from there, and an unfinished quiz can be continued on another device, as history.md says under "On another device".

## Good to know
- **It may be too much for one commit.** Then the history comes first, and going on with a quiz gets a file of its own.
- **The browser still runs and grades the quiz,** and saves it in IndexedDB as before. Sending comes after that, and no page waits for it.
- **Two devices follow the rule for two tabs,** which is built: `isAhead` and `otherTabNotice` in `frontend/src/features/take_quiz/logic.ts`, and `useSavedQuiz`. If the server sends back a quiz that has got further, the page goes on with it. Only the notice needs other words: "on another device".
- **What isn't sent yet** goes along with the next answer, or when the site is opened again. So the saved quiz needs to know how many of its answers the account has. That must be an optional field: a higher `QUIZ_FORMAT` throws away every visitor's unfinished quiz.
- **No request when the visitor comes back to a tab.** `useSavedQuiz` reads only the browser's copy then, and it must stay like that. TanStack Query would ask the server by itself, unless `refetchOnWindowFocus` is off.
- **Keep the browser's copy of the history too,** or the stars and the missed questions would be missing for the seconds in which the server wakes up.
- **One place changes for every page:** `useAttempts`, `useAttempt` and `useClearAttempts` in `frontend/src/shared/attempts/useAttempts.ts`, and `saveAttempt` in `store.ts` next to it. The history, the missed questions, the progress and the gold stars all follow from these.
- "Clear history" also deletes the last finished quiz of each mode (`useDeleteFinishedQuizzes`), and leaves an unfinished one alone.
- The history page says "Kept in this browser only", which isn't true for them.
- The minigame's best score stays in the browser.

## To decide
- What stays in the browser after signing out. Suggestion: nothing of the account, because the next person at a shared computer shouldn't see it. Answers that aren't sent yet are sent first.
