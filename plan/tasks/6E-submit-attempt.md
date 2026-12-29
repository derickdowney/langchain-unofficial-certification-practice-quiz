# 6E: Save a quiz on the server, answer by answer

**Needs:** 6C, 3B, 2C, 5F
**Implements:** plan/spec/history.md, plan/spec/observability.md
**Who:** agent
**Status:** outline

## Goal
Tables for attempts and their answers, and the slices `save_attempt` and `submit_answers`. A signed-in user's quiz is on the server from its start, with each answer as soon as it's given. So another device can go on with it (6G).

## Good to know
- **What it has to do** is in history.md, "On another device". The JSON is under "The attempt format" there, and its types are in `frontend/src/shared/attempts/attempt.ts`.
- **`save_attempt` takes the whole quiz,** when it starts. Later, it also takes one that was started offline, or a finished one from the browser's history (6I). An exam of 194 questions is about 25 KB.
- **`submit_answers` takes one answer or several,** because some may have waited while the browser was offline.
- **One row for each question, from the start of the quiz:** its place, `revision_id` and `choice_order`. `selected` and `correct` are empty until it has an answer. The last answer also sets the attempt's `finished_at`, and then it's in the history.
- **The first answer counts, in a single step:** `UPDATE … WHERE selected IS NULL`. If the code read first and wrote after that, two devices could both win. In a try with two answers at the same moment (December 2026), one was saved, and the other changed no row.
- **Both slices give back every saved answer,** so that a page whose answer came too late can go on from there.
- **Sending anything twice must change nothing.** The browser sends it again if it got no response. `id` is the quiz's random ID.
- **One unfinished quiz for each user and mode:** a unique index `WHERE finished_at IS NULL`. A new quiz replaces the older one, but never the other way round: an old page may still send one that was replaced long ago. Compare `started_at`, as `isAhead` in `frontend/src/features/take_quiz/logic.ts` does for two tabs. A finished quiz replaces nothing, and is always saved.
- **Grade each answer** with `is_correct(choices, selected)` from `backend/shared/grading.py`, and ignore the browser's `correct`. Pass the choices as they come from the database.
- `revision_id` is the `id` of a row in `question_revisions`. Retired questions still have theirs.
- Older attempts have no `choice_order`, `tags` or `only`, and older exams have `settings: null`. 6I sends such attempts.
