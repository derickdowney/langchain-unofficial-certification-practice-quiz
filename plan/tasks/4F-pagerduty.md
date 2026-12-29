# 4F: Set up PagerDuty [you]

**Needs:** 1E
**Implements:** plan/spec/on-call.md ("On-call with PagerDuty")
**Who:** the owner, guided by an agent
**Status:** on hold. PagerDuty dropped its Free plan in December 2026, and the owner liked none of the other ways. They may look at it again at the very end, after 8L. Don't suggest it before that

## Goal
When something in production breaks, the owner's phone rings. PagerDuty is set up the way a team would do it, with a service, a schedule and an escalation policy, and Honeycomb can send alerts to it. The first alert itself comes in 4H.

## What waits with it
4H, 4J and all of phase 7. If the owner wants alerts after all, set the statuses back: 4H and 4J were `ready`, and 7A to 7H `outline`.

## What there is to choose from
From the companies' own pages, on December 29, 2026. Check it again before you ask the owner.

| | Cost | What to know |
|---|---|---|
| PagerDuty's trial | Nothing, for 14 days | Then the account expires. It needs a work email and refuses Gmail, and langchain-quiz.com can't receive email yet |
| PagerDuty Professional | $25 a month, or $252 a year | It starts with the same trial |
| ilert's Free plan | Nothing | It has the limits of PagerDuty's old Free plan: 5 people, 1 schedule, 1 escalation policy, and 100 calls and texts a month. Its form asks for a work email too. With [its guide for Honeycomb](https://docs.ilert.com/integrations/inbound-integrations/honeycomb), an alert closes by itself when the problem is over |

PagerDuty's free developer account is no way out: its agreement allows it only for building apps that work with PagerDuty.

## Good to know
- **Only `production` may ever page.** Honeycomb's other environment is `development`.
- **An alert's severity decides how loud PagerDuty is:** `critical` and `error` are high urgency, `warning` and `info` are low.
- **PagerDuty shows deploys ("change events") only with a paid add-on.** Honeycomb's markers do it for free (4I), and each runbook says to check for a recent deploy first.

## Steps
These are for PagerDuty. The owner does them in the browser and on their phone. The agent explains each one and waits. The owner never pastes the integration key into the chat.

1. Sign up at pagerduty.com, and write down when the trial ends.
2. Install the PagerDuty app on the phone, sign in and allow notifications. On an iPhone, also allow **Critical Alerts**, which make a sound in silent mode. On Android, allow the app to override Do Not Disturb.
3. Add a phone number to the profile. Save PagerDuty's numbers as a contact that may ring at any time.
4. Set the notification rules in the profile:
   - **High urgency:** a push notification and a phone call at once, and the call again after 5 minutes
   - **Low urgency:** a push notification or an email, with no call
5. Create the on-call schedule, "Primary", with the owner on call all the time.
6. Create the escalation policy, "LangChain quiz": notify the schedule "Primary". If nobody acknowledges within 10 minutes, notify it again, and repeat a few times. With one person there is nobody else to escalate to.
7. Create the service, "LangChain quiz (production)", with that escalation policy. Under "How should responders be notified?", choose the option based on the alert's severity. If the plan doesn't offer it, choose high urgency for everything and write that down.
8. On the service's Integrations tab, add an integration of the type **Honeycomb**, and copy its integration key.
9. In Honeycomb, go to Team Settings → Integrations, add an integration with the provider PagerDuty, and paste the key. Name it "PagerDuty: production". In Honeycomb this belongs to the whole team and not to one environment, so the name is the reminder: only triggers in the `production` environment may use it.
10. Test PagerDuty on its own: create an incident by hand on the service, with high urgency. Assign it to the escalation policy: PagerDuty notifies nobody about an incident that you assign to yourself. The phone should get the push and the call. Acknowledge it on the phone, then resolve it.
11. The agent corrects plan/spec/on-call.md wherever something turned out differently.

## Out of scope
- The first trigger, and testing the way from Honeycomb to the phone (4H)
- Slack, status pages and PagerDuty's paid features
- Alerts from `development`, which never page anyone

## Done when
- The test incident rang the owner's phone, and the owner acknowledged and resolved it there.
- The integration is listed in Honeycomb's Team Settings.
- The schedule shows the owner on call right now. This matters: Honeycomb's documentation says PagerDuty creates no incident when nobody is on call.
- plan/spec/on-call.md matches what was set up.
