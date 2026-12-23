# 8Q: Explain Module 2, and make explanations a rule

**Needs:** 8P
**Implements:** plan/spec/question-bank.md
**Who:** agent; the owner reads as many explanations as they like

## Goal
The 30 questions about LangSmith Agent Server explain their right answer. Then every question on the site does, and no new one can go live without an explanation.

## Read first
- Completion notes of 8O and 8P
- plan/tasks/8C-writing-guide-and-mcp.md, which describes how drafts become finished questions

## Steps
1. Write and check the 30 explanations, as in 8P.
2. In `backend/features/import_questions/handler.py`, make a finished question without an `E:` line an error. A draft still doesn't need one.
3. In `frontend/src/shared/ui/Explanation.tsx`, the line "Learn more" stands in for questions without an explanation. Remove it if none is left.
4. Say so in `content/README.md` and plan/spec/question-bank.md. In 8C, make the explanation and the titles of the sources a part of finishing a question.

## Out of scope
- New questions (8C, 8D)

## Done when
- `make check` and `make e2e` pass.
- `git diff` on the question file shows only new `E:` lines, and new `source:` lines that an explanation needs.
- Without its `E:` line, a finished question stops `make check-content` with a message that says what is missing.
- The owner has looked at them.

## Completion notes
- **The 30 texts have 37 words on average,** and 40 at most. None of the questions needed another source.
- **All 194 explanations were opened in the app,** in windows of a phone's and a computer's size. Each had the right text and links, and was in view together with the button.
- **Without its `E:` line, a finished question stops the import:** "it needs an explanation, `E:`, below its answers". So does `make check-content`, and with it CI. A draft still doesn't need one.
- **The database and the API still allow a question without one.** Old revisions have none. And during a deploy, the new code serves the old questions until the import, which comes last.
- **The line "Learn more" is gone.** A question without an explanation can only be in a quiz that was saved earlier, and only if the question has changed since. Then nothing is there.
- For 8C: the explanation, and a title for each source, are now part of finishing a question.
- `always-on-agent-traits`: the three words (remote, long-running, multiplayer) are from the course itself. Its public page doesn't list them, so the explanation only says what they mean.
