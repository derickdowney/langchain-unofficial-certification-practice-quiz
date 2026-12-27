# 6F: List, open and clear attempts on the server

**Needs:** 6E
**Implements:** plan/spec/history.md
**Who:** agent
**Status:** outline

## Goal
The slices `list_attempts`, `get_attempt` and `clear_attempts`, for the signed-in user only.

## Good to know
- They must give what `frontend/src/shared/attempts/useAttempts.ts` gives the pages today: every attempt, the newest first, and one attempt with its questions as the visitor saw them, with the choices in their `choice_order`.
- `FAULT_INJECTION` can't break a route that has an ID in its path, because it compares whole paths.
