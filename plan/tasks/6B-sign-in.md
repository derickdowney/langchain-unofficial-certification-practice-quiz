# 6B: Sign in with WorkOS

**Needs:** 6A, 1F
**Implements:** plan/spec/sign-in.md, plan/spec/observability.md
**Who:** agent
**Status:** outline

## Goal
The slices `sign_in` and `complete_sign_in`, a users table, and a session in a sealed cookie.

## Good to know
- **The callback's address carries a one-time code, and the tracing records whole addresses** (`http.url`, `http.target`). Overwrite it there, as `_redact_client_ip` in `backend/shared/telemetry.py` does with IP addresses.
- A callback that isn't registered shows the app in a browser, and no error.
- Store the WorkOS user ID, and only what the page shows about a user.
- New settings must exist in production before the push (`backend/CLAUDE.md`).
