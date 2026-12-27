# 6D: Sign in and out on the site

**Needs:** 6C, 1H
**Implements:** plan/spec/sign-in.md, plan/spec/design.md, plan/spec/observability.md
**Who:** agent; the owner looks at the result
**Status:** outline

## Goal
Visitors can sign in and out, and the traces say whether a visitor is signed in.

## Good to know
- **design.md has a proposal, under "The history":** a line at the top of the page, in plain words, hidden while a question is on screen. Show the owner a picture before building it.
- `apiGet` in `frontend/src/shared/api.ts` has waited for its first caller since 3C. It throws an `ApiError` with the status, or `fetch`'s own `TypeError` if there is no answer at all.
- In the traces, a user is only `app.user.id`, an internal ID: no name and no email.
- The whole quiz must go on working without an account, and while the API is down.
