# 6J: End-to-end tests for signed-in visitors

**Needs:** 6I, 3H
**Implements:** plan/spec/sign-in.md, plan/spec/scope.md
**Who:** agent
**Status:** outline

## Goal
The flows of phase 6 run in `make e2e`: sign in, save a quiz, see it in the history, go on with a quiz on another device, move the browser's history, sign out.

## Good to know
- **Two browser contexts are two devices.** One of them stays open while the other goes on with the quiz, and then answers a question that already has an answer.
- **It settles how a test signs in,** an open question in scope.md. The way must also work against production, because 7E's check signs in the same way. So no shortcut that exists only in development or in tests.
