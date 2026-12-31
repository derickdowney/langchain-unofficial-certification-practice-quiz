# 4N: Let more visitors in at the same moment [you]

**Needs:** nothing
**Implements:** plan/spec/architecture.md
**Who:** the owner, guided by an agent
**Status:** outline

## Goal
The live site answers many visitors at the same moment. Today it refuses requests with a `503` when more than about ten arrive at once. If that hits the page's JavaScript, the visitor sees an empty page until they load it again. Do this before 8L, when more visitors come.

## Good to know
- **Found by accident on 2026-12-30:** six browsers opened the site together, and two of them stayed empty. Then 2 of 16 requests at once were refused with `{"message":"Service Unavailable"}`, which is API Gateway's own answer when Lambda takes no more. Of 40 requests, eight at a time, none was.
- **The reason is AWS's limit for this new account: 10,** as the owner looked up on the same day. Lambda runs one copy of the app for each request at a time. The usual limit is 1,000 copies. Nothing in `infra/` sets a limit.
- **To look it up again:** `aws lambda get-account-settings --profile langchain-quiz --query AccountLimit.ConcurrentExecutions`.
- **A first visit makes five requests, up to three of them at once.** So four new visitors in the same moment can be too many.
- **AWS raises the limit on request,** and a higher one costs nothing by itself: in the Service Quotas console, in the region Ohio, *AWS Lambda*, *Concurrent executions*, *Request increase at account level*. Service Quotas is on AWS's list of services for a project like ours (December 2026). If it refuses all the same, a support case can ask: settings.aws.com, *Support*, *Create case*. AWS usually approves small raises by itself, and a person looks at larger ones. It doesn't say how long that takes.
- **The owner asked for 1,000 on 2026-12-31, and the request is pending.** The tab *Request history* on the same page shows its state. Once it's granted, try 40 requests at once, and correct "About ten requests at once" in architecture.md.
- **How many it takes:** at most about 130. That's the burst of 40 that `infra/api.tf` lets through, and 20 more for each of the 4.5 seconds in which new copies start. Ask for the usual 1,000 all the same, so that nobody has to ask twice.
- **The costs stay bounded without this limit,** because `infra/api.tf` lets through 20 requests a second, in bursts of 40.
- **Each copy opens its own connection to the database** (`backend/shared/db.py`). Neon's pooler accepts 10,000, and works on about 100 at a time (its documentation, December 2026), so that's enough.
- **The same can happen in the second of a deploy:** the page is still from the old version, but the new one is already asked for its JavaScript and answers 404. That's the likely reason why a page didn't load on 2026-12-30, right after a switch.
- **What we could do ourselves:** the page loads itself again, once, if its JavaScript doesn't arrive. That would help against both. If AWS says no, the built files could also come from somewhere else than Lambda.
