# Spec: LangChain Certification Practice Quiz

> **What the site does, and why,** in one file per area. It's kept up to date: whoever changes the site changes these files too. What isn't built yet says so.
>
> **Agents:** read only the file you need. The [map](#map) at the bottom says which. If you change one, look at the open tasks about it: `grep -l plan/spec/<file>.md plan/tasks/*` lists them.

## Goal

Build a free, unofficial online practice quiz that prepares people for the LangChain Academy certification exam.

LangChain Academy offers a 20-question practice quiz. This project goes further. It has a bank of **hundreds of questions**, written to be **harder than the real exam**. It has two modes:
- **Exam Mode** tests whole topics, with no word about right or wrong until the end. Users choose the topics. Each topic has a gold star to win, and all of the stars together win a minigame.
- **Practice Mode** says after each answer whether it was right, and lets users choose what to work on.

Someone who passes this quiz consistently can be confident of passing the official 40-question certification.

The project is also a learning exercise for its owner. It gives hands-on experience with:
- running a website for outside users and monitoring it with **OpenTelemetry tracing in Honeycomb**
- being **on call** for that website with **PagerDuty**: getting paged when it breaks, responding to the incident and writing up what happened. This is on hold (see [on-call.md](on-call.md))
- hosting a website on **AWS**, with its setup written as code in **Terraform**
- adding sign-in with **WorkOS**
- building a **LangChain deep agent** into a real product

### What success looks like
- Nobody mistakes the site for an official LangChain one: it says it is unofficial as soon as a visitor arrives, and on every page.
- Moving between questions is instant, with no loading. The page never waits for the network, also when it saves the answers of a signed-in learner (phase 6).
- Questions can be added, changed or removed without touching application code.
- The whole quiz works without signing in, in both modes. Signing in will add saved history, and quizzes that can be continued on another device (phase 6).
- Any user action can be followed from start to finish in Honeycomb, from the click in the browser to the database query.
- When the live site breaks, the person on call is paged. The page links to a runbook and to the Honeycomb data needed to find the cause. (On hold.)

## Users

| User | What they do |
|---|---|
| Visitor | Takes quizzes in either mode without an account. Their history stays in their browser. |
| Signed-in learner (phase 6) | Takes quizzes too. Their history and their unfinished quizzes are saved to their account, and are available on any device. |
| Content author | Writes and edits questions in content files (see [question-bank.md](question-bank.md)). |
| On-call responder (on hold) | The project owner. Gets paged through PagerDuty when the live site has a problem, fixes it and writes up what happened (see [on-call.md](on-call.md)). |

## Map

| File | What it covers |
|---|---|
| [disclaimer.md](disclaimer.md) | The "unofficial" wording, where it appears, and asking LangChain for their blessing |
| [question-bank.md](question-bank.md) | Question types, difficulty, accuracy, topic paths and exam sections; drafts and finished questions in text files, and the import; the placeholder questions that the end-to-end tests use |
| [quiz-modes.md](quiz-modes.md) | Exam Mode, Practice Mode, and what both modes share |
| [design.md](design.md) | How the site looks, the owner's priorities for it, and the browser tab's icon |
| [history.md](history.md) | Attempt history when signed in or not, going on with a quiz on another device, and grading on the server |
| [sign-in.md](sign-in.md) | Optional sign-in with WorkOS, the session cookie, and what is kept about a user. Not built yet |
| [observability.md](observability.md) | Tracing to Honeycomb: every custom span and attribute, how to find a trace, and the plan's limits |
| [on-call.md](on-call.md) | PagerDuty, incident response, runbooks and game days. On hold |
| [study-coach.md](study-coach.md) | The future study coach agent. Not planned yet |
| [bank-loading.md](bank-loading.md) | Loading the bank once, IndexedDB and background refresh |
| [architecture.md](architecture.md) | Database, hosting and technology stack |
| [ecs-fargate.md](ecs-fargate.md) | A possible future move to a bigger AWS setup. Not planned |
| [scope.md](scope.md) | What's not planned, and the open questions |
| [glossary.md](glossary.md) | Terms used across the project |
