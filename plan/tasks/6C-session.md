# 6C: Sign out, and find out who is signed in

**Needs:** 6B
**Implements:** plan/spec/sign-in.md
**Who:** agent
**Status:** outline

## Goal
The slices `sign_out` and `get_current_user`, and one session check in `backend/shared/` for every route that needs a session.

## Good to know
- The question bank stays public. The routes for the history need a session.
