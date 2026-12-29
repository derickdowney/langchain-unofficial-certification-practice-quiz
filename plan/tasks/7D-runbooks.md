# 7D: A runbook for every alert that can page

**Needs:** 7B
**Implements:** plan/spec/on-call.md
**Who:** agent
**Status:** on hold, like 4F

## Goal
Every alert that can page has a runbook in `docs/runbooks/`, which the page links to.

## Good to know
- `docs/runbooks/README.md` (4H) has the sections that each one needs.
- One of the causes to cover: at the spend limit of $20 a month, AWS pauses the whole project, and after 90 days it deletes it (architecture.md, "Hosting").
