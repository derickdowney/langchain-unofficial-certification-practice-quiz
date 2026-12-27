# 6E: Save an attempt on the server

**Needs:** 6C, 3B, 2C, 5F
**Implements:** plan/spec/history.md, plan/spec/observability.md
**Who:** agent
**Status:** outline

## Goal
Tables for attempts and their answers, and the slice `submit_attempt`, which grades an attempt and saves it for the signed-in user.

## Good to know
- The format is in history.md, "The attempt format". The types are in `frontend/src/shared/attempts/attempt.ts`.
- `id` is the quiz's random ID, so saving the same attempt twice must change nothing.
- **Grade it again** with `is_correct(choices, selected)` from `backend/shared/grading.py`, and ignore the browser's `correct`. Pass the choices as they come from the database.
- `revision_id` is the `id` of a row in `question_revisions`. Retired questions still have theirs.
- Older attempts have no `choice_order`, `tags` or `only`, and older exams have `settings: null`. 6I sends such attempts.
- An exam of 194 questions is about 25 KB.
