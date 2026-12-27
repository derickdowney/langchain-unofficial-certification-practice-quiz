# 6I: Move the browser's history into an account

**Needs:** 6G
**Implements:** plan/spec/history.md
**Who:** agent; the owner looks at the result
**Status:** outline

## Goal
After a visitor signs in, the app offers to move the history in their browser into their account. The slice is `import_local_history`.

## Good to know
- It sends the same JSON as 6E, so the server grades it again, and sending it twice changes nothing.
- Attempts from every earlier version of the app must work: see history.md, "The attempt format".
- The minigame's best score doesn't move.

## To decide
- What happens to the browser's copy once the server has saved it
