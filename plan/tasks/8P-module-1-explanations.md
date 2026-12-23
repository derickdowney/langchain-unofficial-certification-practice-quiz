# 8P: Explain the rest of Module 1

**Needs:** 8O
**Implements:** plan/spec/question-bank.md
**Who:** agent; the owner reads as many explanations as they like

## Goal
The other 147 questions of Module 1 explain their right answer: Context (43), Context Hub (6), Tools (18), MCP (11), Human in the Loop (10), Middleware (15) and Subagents (44).

## Read first
- Completion notes of 8O, which say what the owner wants from an explanation
- "Explanations" in `content/README.md`

## Decisions
- **One topic after the other,** in the order of the file, with that topic's pages of the docs open. Import after each one, so that a mistake shows up early.
- **Nothing else in the file changes,** as in 8O.
- **Don't say more than the question does when the docs know more.** For example, `human-in-the-loop-decisions` has three right answers, but the docs also have a fourth decision, `respond`. So its explanation can't say that there are only three.

## Steps
1. For each topic: read its sources, write the explanations, and check them as in 8O, step 4.
2. Read all of them once more in one go. The same term must be explained in the same way everywhere.
3. List for the owner every question that the docs contradict, with the page and what it says.
4. Import them, and show the owner the demo. They can practice one topic at a time.

## Out of scope
- Module 2 (8Q)

## Done when
- `make check` passes.
- `git diff` on the question file shows only new `E:` lines, and new `source:` lines that an explanation needs.
- Each of the 164 questions of Module 1 has an explanation.
- The owner has looked at them.

## Completion notes
_Not started._
