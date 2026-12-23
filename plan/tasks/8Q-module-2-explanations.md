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
_Not started._
