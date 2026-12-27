# 5H: Flag questions

**Needs:** 5G
**Implements:** plan/spec/quiz-modes.md, plan/spec/history.md, plan/spec/observability.md
**Who:** agent; the owner looks at the result
**Status:** on hold. The owner tried the finished feature in December 2026 and doesn't want it for now: it adds complexity to a minimal site, without making it much better. Don't do this task, or merge its branch, unless they ask for it

## Goal
Visitors can flag a question to come back to later: during a quiz in either mode, in its results, and in the history.

## Good to know
- **It's finished on the branch `flag-questions`,** one commit on top of 5G, with the full version of this file. `main` has moved on since, so take it as a drawing of the feature, not as something to merge.
- **The browser database's version 4 is taken.** That branch used it, so the owner's browser may have it. The next task on `main` that adds a store must use 5.
- A flag needs a key of its own that is neither a digit nor Enter, ←, → or E.
- Amber means "missed" on an answered question, so a flag needs another color.
