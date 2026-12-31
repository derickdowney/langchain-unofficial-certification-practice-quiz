# Architecture

## Database: PostgreSQL
- It stores:
  - the question bank: topics, questions and revisions
  - the quizzes of signed-in users with their answers, finished or not. There is no table of users: each quiz has WorkOS's ID of its user ([history.md](history.md#in-an-account))
- Why PostgreSQL:
  - The data is relational: attempts → answers → question revisions.
  - JSONB columns suit question choices and the answers users select.
  - SQLAlchemy and OpenTelemetry both support it well.
  - Cheap managed hosting is widely available.
- In production it runs on Neon (see "Hosting" below).
- Code accesses it through SQLAlchemy 2.x. Schema changes use Alembic migrations.
- In local development, Postgres runs in Docker Compose.

## Hosting

Chosen in December 2026. It costs about $1 a month and still gives the owner experience with AWS.

```
Browser ─► Route 53 ─► API Gateway (HTTPS) ─► Lambda (React + API) ─► Neon Postgres
GitHub Actions ─► ECR ─► Lambda
```

| Part | Choice |
|---|---|
| App | One container image on AWS Lambda, in `us-east-2` (Ohio). It serves the built frontend, and the API under `/api`. The Lambda Web Adapter lets the normal web server run there |
| Front door | An API Gateway HTTP API, with an HTTPS certificate from ACM |
| Domain | `langchain-quiz.com`, with its DNS in Route 53 |
| Database | Neon Postgres 18 on the Free plan, in the same region |
| Secrets | AWS Systems Manager Parameter Store, as encrypted values |
| Infrastructure | Terraform, in `infra/`. Secrets never go in its files or its state |
| Deploys | GitHub Actions, with temporary AWS credentials through OIDC, so no AWS key is stored in GitHub |

What this means for the app:
- **Slow first visit:** after a quiet spell, Lambda has to start up, which takes about 3 seconds. Returning visitors notice it less, because the question bank is stored in their browser. In an account, Neon may have to wake up too, which takes another second. A new image's very first start can take 29 seconds, and API Gateway gives up at 30. So each deploy calls its new version once before visitors get it.
- **About ten requests at once:** Lambda starts one copy of the app for each, and AWS allows this new account only ten. The next request gets a `503` from API Gateway. It never reaches the app, so no trace shows it (4N).
- **Traces:** Lambda pauses the app between requests, so traces must be sent before each response ends. Otherwise some are lost.
- **Only the accounts need the database.** Everybody else gets the questions from a file in the image ([bank-loading.md](bank-loading.md)). So visitors without an account use up nothing of Neon's Free plan, however many come. If the database stops, they don't notice.
- **Database hours:** the Free plan allows 100 compute-hours a month, which is about 400 hours awake at the smallest size (a month has about 730). The database sleeps after 5 minutes without queries. Anything that queries it on a schedule, such as an uptime check, must run sparingly: if the hours run out, no account can load or save anything until the next month. Neon's pay-as-you-go plan has no monthly minimum, so it is the way out.
  - **When the hours run out** (Neon's documentation, December 2026): the database is suspended until the next month or until the plan is upgraded, and connections fail with SQLSTATE `53000`. No data is lost. **The Free plan sends no warning.** The same happens after 5 GB of data transfer in a month. Accounts take little of that: 0.2 MB for a practice quiz of 50 questions, and 135 KB for each page load with 40 saved quizzes (measured in December 2026).
  - **Where to see the hours used:** the Neon console, the project's **Overview** page, in the **Usage** section on the right, as "Compute" in CU-hours.
  - The compute is fixed at 0.25 CU (both ends of the autoscaling range), and suspends after 5 minutes without queries.
  - **Signed-in quizzes use up these hours,** because every answer is saved at once ([history.md](history.md#on-another-device)). An estimate from December 2026: the Free plan is enough for about 17 quizzes a day of an hour each, or 45 of 20 minutes. If only finished quizzes were saved, it would be about 110. Above that, the pay-as-you-go plan costs $10 to $20 a month. At $20, the database is awake all the time, so it stays at that until the site needs a bigger one.
- **Database storage:** the Free plan has 1 GB. An answer in an account takes about 130 bytes, so that's enough for 140,000 quizzes of 50 questions. A full account takes 14 MB ([history.md](history.md#in-an-account)), or up to 80 MB if a script has filled it. **Once it's full, everything can still be read, but nothing can be saved any more** (Neon's documentation, December 2026).
- **A copy each night:** a workflow (`copy-database.yml`) makes a branch of the database in Neon, which deletes itself after seven days. So a mistake of ours costs the accounts the quizzes of one day at most, if somebody notices it within a week. [A runbook](../../docs/runbooks/bring-back-quizzes.md) says how to bring them back.
  - The copies cost nothing. Without a compute, they use no hours, and Neon counts the 1 GB for each branch on its own.
  - The Free plan has room for ten branches. The original and seven copies leave two, for a copy made by hand and for a repair.
  - Nothing is copied to a place outside Neon. If the whole project is deleted by mistake, Neon can bring it back for seven days, with its branches (Neon's documentation, December 2026).
- **The app's connection goes through Neon's pooler** (PgBouncer), which can give each transaction another connection to the database. So nothing may last longer than its transaction, such as a `SET` or a lock.
- **Waking the database:** the connection timeout must allow for Neon starting up. Neon may also be suspending just as something connects, which ends the connection. So the deploy tries migrations and imports three times.
- **Migrations and imports** run from GitHub Actions, which can reach Neon directly. Both come before the release, while the old version still serves the old questions.
- **Rolling back** means pointing Lambda at the previous version of the app, which is kept, together with its questions.
- **Costs stay bounded:** the AWS account is a project in the AWS projects console, with a **spend limit of $20 a month** (the lowest it allows). It emails at 50%, 75% and 90%, and texts at 90%. At the limit the project **pauses**: its resources stop, so the site goes down, but the data is kept. Raising the limit resumes it, and some resources may then need starting by hand. **After 90 days paused, AWS deletes the project and everything in it.** API Gateway also limits how many requests it accepts, so a flood of requests can't use up the limit quickly.
- **Region:** the project's account allows only `us-east-2` (Ohio). In other regions, a service control policy set by AWS refuses Lambda, Parameter Store, ECR, API Gateway and the rest. Global services such as IAM and Route 53 work as usual.
- **Certificates:** ACM refuses the project's own sign-in (`AccountFullAccessRole`, as `aws login` gives it) with "Caller is not authorized to perform action in KMS", but works for an ordinary IAM role. So Terraform runs as `langchain-quiz-terraform`, a role with administrator rights that only that sign-in may switch to ([infra/README.md](../../infra/README.md)). The console's sign-in wasn't tried (December 2026).
- **Only HTTPS:** `http://langchain-quiz.com` gets no answer, because API Gateway takes only HTTPS. Browsers try that first.
- **Bots** ask for many addresses outside `/api` that don't exist. They make up nearly all of API Gateway's `4xx` count, and aren't traced.
- **Changing a build setting,** such as the browser's Honeycomb key, releases nothing by itself, because no file has changed. Run the CI workflow by hand with `release` ticked, on a commit that has never been released. One that has keeps its image.

The same image also runs outside Lambda, so the app isn't tied to it. [ecs-fargate.md](ecs-fargate.md) describes a bigger AWS setup as a possible future step.

## Technology stack

| Area | Choice |
|---|---|
| Frontend | React + TypeScript, built with Vite |
| Routing / server data | React Router, TanStack Query |
| Browser storage | IndexedDB (through the `idb` library) |
| Markdown and code display | react-markdown with syntax highlighting |
| Backend | Python 3.14, FastAPI, Pydantic v2 |
| Python tooling | uv (packages), Ruff (lint and format), Pyrefly (type checks), pytest |
| Database | PostgreSQL, SQLAlchemy 2.x, Alembic |
| Question content | Plain text files in a format of our own, which the import command checks |
| Authentication | WorkOS AuthKit with the WorkOS Python SDK, and WorkOS's emulator for development and tests (see [sign-in.md](sign-in.md)) |
| Observability | OpenTelemetry → Honeycomb (OTLP) |
| On-call and incidents | Nothing yet. PagerDuty, with alerts from Honeycomb, is on hold (see [on-call.md](on-call.md)) |
| Study coach (future) | LangChain deep agents (managed deep agents, `mda` CLI) on LangSmith |
| Frontend tests | Vitest + React Testing Library; Playwright for end-to-end tests |
| Local development | Docker Compose (Postgres) |
| Hosting | AWS Lambda and API Gateway, Neon Postgres, Terraform |
