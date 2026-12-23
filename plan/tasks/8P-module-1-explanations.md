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
- **The 147 texts have 37 words on average,** and 40 at most. Written and added as in 8O: each claim was checked on the question's sources, and a script made sure that nothing else in the file changed.
- **8 questions needed one more page,** so there are 306 `source:` lines now. It's the same 63 pages as before, each with one title.
- **All of them were read once more in one go,** so a term is explained in the same way everywhere. For example, the *harness* is "the software around the model", and a *skill* is "a guide for one kind of task".
- **One question changed, at the owner's request.** In `skill-advantage-over-instructions`, the wrong answer "It can use tools that the agent doesn't have" was no longer clearly wrong: by now, the Deep Agents page on skills says that a skill can bring its own tools (`deepagents>=0.7.22`). It's "It stays in context when older messages are summarized" now. A summary can drop a skill's text, but instructions are read on every run.
- **In two more, the docs say something else,** but the questions are still right:
  - `human-in-the-loop-decisions`: the docs have a fourth decision, `respond`. The question only asks which of its answers a person can choose.
  - `async-result-during-approval`: the docs don't mention this case. The answer follows from "While the supervisor is busy, it receives those notifications before its next model call".
- **LangChain's own pages disagree** on whether Context Hub can restore an old version, so no explanation says that it can.
