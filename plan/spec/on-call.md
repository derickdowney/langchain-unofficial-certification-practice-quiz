# On-call and incident response

**On hold, by the owner's decision in December 2026: there are no alerts.** PagerDuty had just dropped its Free plan, and the owner liked none of the other ways. They may look at it again at the very end, when the site is finished (8L). Until then, nobody is told when the live site breaks. The tasks that wait are 4F, 4H, 4J and all of phase 7.

**What works today** is the [rollback](../../docs/runbooks/roll-back.md), and breaking a route on purpose (`backend/shared/fault_injection.py`). The deploy markers (4I) don't need alerts, and are still to come. Everything else below is the plan for later.

The owner is on call for the live site, the way a developer on a software team would be. PagerDuty handles the on-call side (see "On-call with PagerDuty" below).

- When a production alert fires, PagerDuty pages the person on call.
- The responder handles each incident in these steps:
  1. **Acknowledge** the page in PagerDuty, so it stops escalating.
  2. **Investigate:** open the alert's runbook and the linked Honeycomb board, and follow the failing traces to the cause.
  3. **Mitigate:** stop the harm to users first, for example by rolling back a deploy. A full fix can come later.
  4. **Resolve** the incident in PagerDuty once users are no longer affected.
  5. **Write a postmortem:** a short, blameless write-up of what happened, how it was found, how it was fixed and what will stop it happening again.
- Every alert that can page has a **runbook** in `docs/runbooks/`: what the alert means, what to check first and how to fix the usual causes. Postmortems go in a folder next to it, from the first drill on (4J). Both are tracked in git.
- **Game days:** a small site may rarely break on its own, so the owner also breaks it on purpose and responds as if it were real.
  - A fault-injection setting, off by default, can make chosen endpoints slow or return errors.
  - Other drills include cutting the app off from its database or deploying a broken build.
  - Each game day ends with a postmortem, like a real incident.

## On-call with PagerDuty
- **Honeycomb detects, PagerDuty notifies.** Honeycomb triggers and SLO burn alerts are the only source of pages. They reach PagerDuty through Honeycomb's built-in PagerDuty integration. PagerDuty decides who is paged, how, and who is next if nobody answers.
- **Page on symptoms, not causes.** Pages come from what users feel: errors and slowness on the main journeys, and SLOs burning their error budget. Causes such as high CPU may show on boards, but they do not page on their own.
- **Two levels of urgency:**
  - *High:* the site or a main journey is broken, or an SLO is burning its budget fast. PagerDuty pages right away, at any hour, by push notification and phone call.
  - *Low:* an SLO is burning slowly, or something is wrong that does not stop users. PagerDuty opens an incident to handle during the day, without waking anyone.
- **Set up as a team would be.** There is one PagerDuty service for the production app, with an escalation policy and an on-call schedule. The owner is the only person on the schedule at first, but others can join the rotation later without other changes.
- **Only production pages.** Only the production Honeycomb environment is connected to PagerDuty. Development alerts never page anyone.
- **Every page carries its context.** Each alert links to its runbook and to the Honeycomb board or query to start from.
- **Deploys are visible.** Each deploy and each rollback puts a marker on Honeycomb's graphs (4I), so a responder can quickly see whether one lines up with the problem. PagerDuty shows them only with a paid add-on.
- PagerDuty keys are secrets, like the Honeycomb keys, and are never committed.
