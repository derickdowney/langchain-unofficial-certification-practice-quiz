# 7G: Game day: a bad deploy [you]

**Needs:** 7D
**Implements:** plan/spec/on-call.md
**Who:** the owner responds; an agent prepares the drill
**Status:** on hold, like 4F

## Goal
A deploy breaks the site on purpose, and the owner fixes it by rolling back. It ends with a postmortem.

## Good to know
- A deploy that doesn't pass its health check never goes live, so the fault must be one that `/api/health` doesn't show.
