# 7F: Game day: the database is gone [you]

**Needs:** 7D
**Implements:** plan/spec/on-call.md
**Who:** the owner responds; an agent prepares the drill
**Status:** on hold, like 4F

## Goal
The app is cut off from Neon on purpose, and the owner handles the page as if it were real. It ends with a postmortem.

## Good to know
- 4J has the first drill, with its workflow and its postmortem, to build on.
- With the database unreachable, `/api/health` can take up to 10 seconds to answer `503`.
- **Visitors without an account won't notice** (4O): only signing in, and saving and loading an account's quizzes, need the database.
