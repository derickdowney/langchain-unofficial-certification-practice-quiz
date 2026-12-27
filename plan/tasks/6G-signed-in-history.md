# 6G: Keep a signed-in user's history in their account

**Needs:** 6D, 6F, 5G, 5I, 5AC
**Implements:** plan/spec/history.md
**Who:** agent; the owner looks at the result
**Status:** outline

## Goal
Signed-in users save each finished quiz to the server, and everything that comes from the history comes from there.

## Good to know
- **One place changes for every page:** `useAttempts`, `useAttempt` and `useClearAttempts` in `frontend/src/shared/attempts/useAttempts.ts`, and `saveAttempt` in `store.ts` next to it. The history, the missed questions, the progress and the gold stars all follow from these.
- "Clear history" also deletes the last finished quiz of each mode (`useDeleteFinishedQuizzes`), and leaves an unfinished one alone.
- The history page says "Kept in this browser only", which isn't true for them.
- The minigame's best score stays in the browser.
