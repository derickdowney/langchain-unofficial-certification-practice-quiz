# 6F: List, open and delete quizzes on the server

**Needs:** 6E
**Implements:** plan/spec/history.md
**Who:** agent
**Status:** outline

## Goal
The slices `list_attempts`, `get_attempt` and `clear_attempts` for the finished quizzes, and `get_unfinished_quizzes` and `delete_unfinished_quiz` for the others. All of them are for the signed-in user only.

## Good to know
- **The unfinished ones** are what another device goes on with (history.md, "On another device"): at most one for each mode, in the same form as `get_attempt` gives a finished one. They aren't in the list, and "Clear history" leaves them. ✕ on the start page deletes one.
- The other three must give what `frontend/src/shared/attempts/useAttempts.ts` gives the pages today: every attempt, the newest first, and one attempt with its questions as the visitor saw them, with the choices in their `choice_order`.
- `FAULT_INJECTION` can't break a route that has an ID in its path, because it compares whole paths.
