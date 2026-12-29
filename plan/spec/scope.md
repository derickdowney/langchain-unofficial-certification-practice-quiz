# Scope

## Not planned for now
- A time limit for Exam Mode
- A mark that says "ready for the exam", overall or for each exam section (the owner decided against it in task 5E). The passes and gold stars of Exam Mode are only about a topic of this quiz (task 5AL).
- A web screen for editing questions (content files are used instead)
- Stopping users from looking up answers (see [bank-loading.md](bank-loading.md))
- Flagging questions to come back to later (the owner decided against it in task 5H, after trying it)
- Free-text search of the questions (Practice Mode filters by topic and tag instead)
- Native mobile apps (the site should work in a phone's browser)
- Alerts, being on call with PagerDuty, SLOs and game days (on hold since December 2026: see [on-call.md](on-call.md))
- Showing an answer on another device at once, with an open connection or with regular requests (the owner decided against both in December 2026: see [history.md](history.md#on-another-device))
- Leaderboards, ads, paid features or social features
- Optional donations towards the running costs (an idea for later: see [disclaimer.md](disclaimer.md#donations-future))
- Moving to ECS Fargate, a bigger AWS setup that costs about $50 a month (an idea for later: see [ecs-fargate.md](ecs-fargate.md))

## Open questions
- Whether LangChain is happy with the site's name, address and questions, and with optional donations (task 5L; see [disclaimer.md](disclaimer.md)).
- Whether browser telemetry goes straight to Honeycomb or through an OpenTelemetry Collector.
- Which Honeycomb plan to use, which sets how many SLOs and triggers there can be (task 7H, on hold; see [observability.md](observability.md)).
- How end-to-end tests sign in without going through WorkOS's hosted sign-in page (task 6J).
- How to keep alerts reliable on a site with little traffic. Real traffic may be too sparse for SLOs to mean much, so a scheduled synthetic check that runs the main journeys may be needed (task 7E, on hold).
- How the study coach appears in the app (chat, a report after each attempt, or both), and how its usage is limited.
- Whether the styling needs a library. Plain CSS has been enough for the look the owner chose (see [design.md](design.md)).
