# 5H: Flag questions

**Needs:** 5G
**Implements:** plan/spec/scope.md
**Who:** agent; the owner looks at the result
**Status:** dropped for good on 2026-12-31

## Goal
Visitors can flag a question to come back to later: during a quiz in either mode, in its results, and in the history.

## Outcome
- **Built, tried and dropped.** The feature was finished on a branch in December 2026. The owner tried it, and never wants it: it adds complexity to a minimal site, without making it much better.
- **They deleted the branch `flag-questions` on purpose.** Don't bring it back, and don't suggest flags again.
- **Version 4 of the browser's database stays unused,** because that branch had it. So `frontend/src/shared/database.ts` went from 3 to 5.
- **6H, the same flags on the server, was deleted too.** Nobody had begun it.
