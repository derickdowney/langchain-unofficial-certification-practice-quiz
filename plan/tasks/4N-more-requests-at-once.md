# 4N: Let more visitors in at the same moment [you]

**Needs:** nothing
**Implements:** plan/spec/architecture.md
**Who:** the owner, guided by an agent
**Status:** outline

## Goal
The live site answers many visitors at the same moment. Today it refuses requests with a `503` when more than about ten arrive at once. If that hits the page's JavaScript, the visitor sees an empty page until they load it again. Do this before 8L, when more visitors come.

## Good to know
- **Found by accident on 2026-12-30:** six browsers opened the site together, and two of them stayed empty. Then 2 of 16 requests at once were refused with `{"message":"Service Unavailable"}`, which is API Gateway's own answer when Lambda takes no more. Of 40 requests, eight at a time, none was.
- **The likely reason is AWS's limit for new accounts.** Lambda runs one copy of the app for each request at a time. The usual limit is 1,000 copies. AWS's documentation says that new accounts have fewer, but not how many. Users report 10. Nothing in `infra/` sets a limit.
- **The owner can look it up:** `aws lambda get-account-settings --query AccountLimit.ConcurrentExecutions`.
- **A first visit makes five requests, up to three of them at once.** So four new visitors in the same moment can be too many.
- **AWS raises the limit on request,** for free: in the Service Quotas console, *AWS Lambda*, *Concurrent executions*. It wants to know what for, and asks for two weeks' notice. Whether the account of this project may ask is open (see "Region" in architecture.md).
- **The costs stay bounded without this limit,** because `infra/api.tf` lets through 20 requests a second, in bursts of 40.
- **Each copy opens its own connection to the database** (`backend/shared/db.py`). So compare Neon's limit with those 40 first.
- **The same can happen in the second of a deploy:** the page is still from the old version, but the new one is already asked for its JavaScript and answers 404. That's the likely reason why a page didn't load on 2026-12-30, right after a switch.
- **What we could do ourselves:** the page loads itself again, once, if its JavaScript doesn't arrive. That would help against both. If AWS says no, the built files could also come from somewhere else than Lambda.
