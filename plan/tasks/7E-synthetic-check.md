# 7E: A scheduled check that uses the site like a visitor

**Needs:** 4D, 6J
**Implements:** plan/spec/on-call.md, plan/spec/scope.md
**Who:** agent
**Status:** on hold, like 4F

## Goal
The main journeys run against production on a schedule, so that alerts have steady traffic to judge. The check also reports when the site doesn't answer at all, because then the app sends no traces.

## Good to know
- It settles an open question in scope.md.
- **Each run wakes the database,** which has about 400 free hours a month. So run it every 30 minutes at most.
- It starts in a clean browser, so it must click "I understand" first.
- **It can't sign in as the end-to-end tests do:** they use WorkOS's emulator, which the live site doesn't talk to. WorkOS's API can create a sign-in code for a user (Magic Auth) without sending an email, but that needs the production API key. So whoever plans this decides whether the check signs in at all.
