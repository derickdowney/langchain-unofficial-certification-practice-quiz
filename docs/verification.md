# Verification: how to trust code that nobody has read

Agents write more code than a person can read. So the question is no longer "is this good code?", but "what would tell us that it's broken?". Cindy Sridharan has drawn a chart with 42 answers, from unit tests to being on call. In November 2026, she wrote that she needs a mix of them to trust code from an agent: "It's not optional anymore." Lauren Tan shows the chart in her talk about letting agents ship code ([Sources](#sources)).

This page explains each one: what it is, how it would work on this site, and with which tool. **It's a map, not a plan.** There are no tasks for it yet, and the owner picks what comes next.

- **"Tried"** means that the tool ran with our own code, in a copy of the repository, on January 1, 2027. The other tools are chosen from their documentation.
- **The tools are free** for a small public project like this one, unless the text says otherwise.

## Why green tests aren't enough

An agent often writes the code and its tests together. If it misunderstood the task, both are wrong in the same way, and everything is green. So the proof has to come from somewhere else:

- **A rule that always holds:** types, lint rules, properties, and a formal model
- **A machine that tries to break it:** mutation tests, fuzz tests, load, chaos, and penetration tests
- **The version that works today:** regression tests, screenshots, tap compare, and canaries
- **Real use:** tracing, monitoring, and the numbers from visitors' browsers
- **People:** the sentences of an acceptance test, usability tests, and whoever is on call

Two rules go for all of them. **A failed check stops the release,** because nobody reads a report that stops nothing. And **an agent never loosens a check to get past it:** a higher limit, a new exception, or a changed sentence needs the owner's OK.

## The four moments

| Moment | What it means | On this site today |
|---|---|---|
| Before production | On a laptop, and on GitHub | Every push runs what `make check` and `make e2e` run |
| Deploy | The new version runs at AWS, but no visitor gets it | A few seconds, for one health check |
| Release | Visitors get the new version, step by step | All of them get it at once |
| After the release | Everybody has it | Honeycomb shows what happens, and a [rollback](runbooks/roll-back.md) takes a minute |

## All 42 at a glance

**Before production**

| | Technique | Tool | Here today |
|---|---|---|---|
| 1 | [Unit tests](#1-unit-tests) | pytest, Vitest | yes |
| 2 | [Functional tests](#2-functional-tests) | FastAPI's `TestClient` | yes |
| 3 | [Component tests](#3-component-tests) | React Testing Library, Vitest's Browser Mode | yes |
| 4 | [Fuzz tests](#4-fuzz-tests) | Schemathesis, Hypothesis | no |
| 5 | [Property-based tests](#5-property-based-tests) | Hypothesis, fast-check | no |
| 6 | [Formal verification](#6-formal-verification) | Quint | no |
| 7 | [Static analysis](#7-static-analysis) | TypeScript, Pyrefly, CodeQL, zizmor, Squawk, Dependabot | partly |
| 8 | [Mutation tests](#8-mutation-tests) | StrykerJS, mutmut | no |
| 9 | [Coverage tests](#9-coverage-tests) | pytest-cov, `@vitest/coverage-v8`, diff-cover | no |
| 10 | [Benchmark tests](#10-benchmark-tests) | CodSpeed | no |
| 11 | [Contract tests](#11-contract-tests) | `@hey-api/openapi-ts`, oasdiff | partly |
| 12 | [Lint tests](#12-lint-tests) | Ruff, ESLint, Prettier, rules of our own | yes |
| 13 | [Acceptance tests](#13-acceptance-tests) | playwright-bdd | partly |
| 14 | [Regression tests](#14-regression-tests) | GitHub Actions | yes |
| 15 | [Smoke tests](#15-smoke-tests) | Playwright | partly |
| 16 | [Usability tests](#16-usability-tests) | Five people and a video call | no |
| 17 | [UI/UX tests](#17-uiux-tests) | Playwright, `@axe-core/playwright` | partly |
| 18 | [Penetration tests](#18-penetration-tests) | OWASP ZAP | no |
| 19 | [Threat modeling](#19-threat-modeling) | OWASP Threat Dragon | no |
| 20 | [Performance tests](#20-performance-tests) | Lighthouse CI, size-limit | no |

**Deploy**

| | Technique | Tool | Here today |
|---|---|---|---|
| 21 | [Integration tests](#21-integration-tests) | Playwright | partly |
| 22 | [Tap compare](#22-tap-compare) | A Python script with DeepDiff | no |
| 23 | [Load tests](#23-load-tests) | k6 | no |
| 24 | [Shadowing](#24-shadowing) | API Gateway's access log, k6 | no |
| 25 | [Config tests](#25-config-tests) | `terraform test`, Checkov | partly |
| 26 | [Soak tests](#26-soak-tests) | k6, memray | no |

**Release**

| | Technique | Tool | Here today |
|---|---|---|---|
| 27 | [Canarying](#27-canarying) | AWS Lambda's weighted alias | no |
| 28 | [Monitoring a release](#28-monitoring-a-release) | Amazon CloudWatch, Honeycomb | partly |
| 29 | [Traffic shaping](#29-traffic-shaping) | The weighted alias, API Gateway's limits | partly |
| 30 | [Feature flagging](#30-feature-flagging) | GrowthBook | no |
| 31 | [Exception tracking](#31-exception-tracking) | Sentry | partly |

**After the release**

| | Technique | Tool | Here today |
|---|---|---|---|
| 32 | [Teeing](#32-teeing) | k6, and the production image on a laptop | no |
| 33 | [Profiling](#33-profiling) | pyinstrument, Chrome | no |
| 34 | [Logs/events](#34-logsevents) | OpenTelemetry, Honeycomb, CloudWatch | yes |
| 35 | [Chaos testing](#35-chaos-testing) | Toxiproxy | partly |
| 36 | [Monitoring](#36-monitoring) | Checkly | no, on hold |
| 37 | [A/B tests](#37-ab-tests) | GrowthBook | no |
| 38 | [Tracing](#38-tracing) | OpenTelemetry, Honeycomb | yes |
| 39 | [Dynamic exploration](#39-dynamic-exploration) | Honeycomb | partly |
| 40 | [Real user monitoring](#40-real-user-monitoring) | `@honeycombio/opentelemetry-web` | partly |
| 41 | [Auditing](#41-auditing) | Git, AWS CloudTrail, `actions/attest` | partly |
| 42 | [On-call experience](#42-on-call-experience) | PagerDuty or ilert | no, on hold |

## Before production

### 1. Unit tests

**What it is:** A test of one function on its own: this goes in, and that must come out. There's no database, no browser, and no network, so hundreds of them run in seconds.

**Here:** We have them. Our logic is in pure functions, so that a test can call it, such as the grading in `backend/shared/grading.py`. Agents write these tests along with the code. Whether they check enough is what 8 finds out.

**Tool:** [pytest](https://docs.pytest.org) and [Vitest](https://vitest.dev)

### 2. Functional tests

**What it is:** A test of one feature from the outside. It sends a request and looks at the answer, and doesn't care how the code gets there.

**Here:** We have them. Each route of the API is tested with a real Postgres behind it, and `backend/hosts/test_web.py` tests the whole app.

**Tool:** FastAPI's [`TestClient`](https://fastapi.tiangolo.com/tutorial/testing/), and Postgres in Docker

### 3. Component tests

**What it is:** A test of one part, with stand-ins for its neighbors. In a big system, the part is a whole service. In React, it's one component of a page.

**Here:** We have both. The backend is tested with a fake WorkOS, and the components in a simulated browser. That browser knows no layout, though. The next step is a real one, for the few components where the layout matters.

**Tool:** [React Testing Library](https://testing-library.com/react), and then Vitest's [Browser Mode](https://vitest.dev/guide/browser/)

### 4. Fuzz tests

**What it is:** A tool sends thousands of random and broken inputs, and waits for a crash. It finds the cases that nobody thought of.

**Here:** Two parts of the site read what others have written. The API gets requests from strangers, and Schemathesis makes up such requests from the API's own description (`/openapi.json`). The question parser, `backend/features/import_questions/schema.py`, promises that "reading never fails", and Hypothesis can hold it to that. Tried: after about 1,100 requests and 3,000 question files, nothing had crashed. But two refusals don't look the way the API describes them.

**Tool:** [Schemathesis](https://schemathesis.readthedocs.io) for the API, and [Hypothesis](https://hypothesis.readthedocs.io) for the parser

**Watch out:** Only use it on a local copy. It also signs out and deletes accounts, so these routes need a run of their own.

### 5. Property-based tests

**What it is:** A normal test has examples. This one has a rule that must always hold, and the tool looks for a case that breaks it. Then it shrinks that case to the smallest one.

```ts
test.prop([answers, answers])("no answer gets lost", (theirs, mine) => {
  const merged = withAnswersOf(accountWith(theirs), quizWith(mine));
  expect(merged.answers).toHaveLength(Math.max(theirs.length, mine.length));
});
```

**Here:** The rules for going on with a quiz on another device fit best: the first answer counts, no answer gets lost, and sending something twice changes nothing. They are in `backend/shared/attempts.py` and `frontend/src/features/take_quiz/chooseQuiz.ts`. Tried on both sides. In the frontend, a second rule like the one above catches a mistake that all of Vitest's 726 tests miss (see 8).

**Tool:** Hypothesis for the backend, and [fast-check](https://fast-check.dev) with `@fast-check/vitest` for the frontend

**Watch out:** When a rule breaks, the rule itself can be wrong. Our first one forgot that a quiz can also be finished on the other device.

### 6. Formal verification

**What it is:** The design becomes a small model, and a tool goes through every state that it can reach. A test shows that some cases work. This shows that no case breaks the rule.

**Here:** One thing deserves it: a quiz that two devices answer, send, and load in any order. Tried with a model of 54 lines. With two devices and three questions, it has 2,713 states, and checking all of them took less than a second. Then we put in a wrong rule, and the tool showed the four steps that overwrite an answer.

**Tool:** [Quint](https://quint.sh), whose language looks like TypeScript, with the model checker TLC. It needs Java, which GitHub's machines have. The older language behind it is TLA+, which Lauren Tan's team uses.

**Watch out:** It checks the model, not the code. So the same rules also belong in 5.

### 7. Static analysis

**What it is:** A tool reads the code without running it, and finds what is visibly wrong: a wrong type, a secret in a log, or a stranger's text in a command.

**Here:** Types are checked on both sides, and a test compares the migrations with the models. To add: CodeQL for security mistakes, zizmor for our workflows on GitHub, Squawk for migrations that lock a table or break the old version, and Dependabot for packages with known holes. Tried: zizmor reads our workflows as they are, and Squawk the SQL that Alembic prints.

**Tool:** TypeScript and Pyrefly today. Then [CodeQL](https://codeql.github.com), [zizmor](https://docs.zizmor.sh), [Squawk](https://squawkhq.com), and [Dependabot](https://docs.github.com/en/code-security/concepts/supply-chain-security/dependabot-alerts).

**Watch out:** The first run always reports a lot. Fix each point, or switch off its rule and say why. From then on, every report means something.

### 8. Mutation tests

**What it is:** A tool makes one small mistake in the code, such as `>=` instead of `>`, and runs the tests. If they still pass, they wouldn't notice that mistake in a real change either.

**Here:** It's the best check of tests that an agent wrote. Start with what must never be wrong: the grading, the ranks, the running quiz, and the question parser. Tried both tools. Of 308 mistakes in four files of the frontend, our tests missed 3. Two of these make no difference in practice. The third one does. Without the check `id === mine.id` in `frontend/src/features/take_quiz/chooseQuiz.ts`, a quiz that was just started could disappear, and none of Vitest's 726 tests notices.

**Tool:** [StrykerJS](https://stryker-mutator.io) for the frontend, and [mutmut](https://mutmut.readthedocs.io) for the backend

**Watch out:** It's slow. These four files took three minutes. So a push should test only the files that it changes, and a nightly run all of them.

### 9. Coverage tests

**What it is:** Measures which lines the tests run. A line that never runs isn't tested. A line that runs may still be unchecked (8).

**Here:** Tried: the tests run 97.6% of the backend's lines, and 99.7% of the frontend's. So the total says little here. A better rule is for each push: every *changed* line must run in a test.

**Tool:** [pytest-cov](https://pytest-cov.readthedocs.io), `@vitest/coverage-v8`, and [diff-cover](https://github.com/Bachmann1234/diff_cover) for the changed lines

**Watch out:** A goal in percent invites tests that run the code and check nothing.

### 10. Benchmark tests

**What it is:** Measures how long one piece of code takes, and compares that with the last version.

**Here:** Little of our code could ever be slow. There are three candidates: reading all question files, building the question bank, and listing an account with hundreds of quizzes.

**Tool:** [CodSpeed](https://codspeed.io), with `pytest-codspeed` and `@codspeed/vitest-plugin`. It simulates the processor, because GitHub's machines are never equally fast.

### 11. Contract tests

**What it is:** Two programs agree on the shape of what they send each other. The test fails if one side changes it alone.

**Here:** Grading has such a test: both sides are checked against `frontend/src/shared/grading-cases.json`. The rest of the API has none, because the frontend's types are written by hand. So generate them from the API's own description, and TypeScript finds the differences. Also compare each new description with the live one, because a tab from yesterday still talks to today's API. Tried: both work, and a renamed field was reported at once.

**Tool:** [`@hey-api/openapi-ts`](https://heyapi.dev) for the types, and [oasdiff](https://www.oasdiff.com) to compare

**Watch out:** Pact is the best-known tool for this, but it's made for teams with separate repositories.

### 12. Lint tests

**What it is:** Fixed rules for the code, which a machine checks in seconds. An instruction can be forgotten, but a broken rule fails the check.

**Here:** We have them, and some are our own: `backend/test_architecture.py` and `frontend/eslint.config.js` keep the slices apart. What's missing is Lauren Tan's habit: each correction of an agent becomes a rule. The Oxford comma would be a good first one. Today, it's only a sentence in `CLAUDE.md`.

**Tool:** [Ruff](https://docs.astral.sh/ruff/), [ESLint](https://eslint.org), Prettier, and pytest for rules of our own

### 13. Acceptance tests

**What it is:** Checks whether it's what the owner asked for, in the owner's words. Most other tests check what the author of the code had in mind.

**Here:** Each task has a list, "Done when". But only the code shows whether a test covers it. With playwright-bdd, a browser test starts with plain sentences:

```gherkin
Scenario: A quiz goes on with another device
  Given I answered two questions on my laptop
  When I open the site on my phone
  Then I see the third question
```

The owner approves the sentences before the work starts, and the agent writes the steps behind them. They are the part that a person still reads.

**Tool:** [playwright-bdd](https://vitalets.github.io/playwright-bdd/), on top of the Playwright tests that we have

### 14. Regression tests

**What it is:** Makes sure that what worked still works. It's less a kind of test than a habit: run all the old ones after each change.

**Here:** We have it. Every push runs them all, and if one fails, nothing goes live. The other half is a rule for agents: for a bug, first write the test that fails, and then fix it.

**Tool:** GitHub Actions

### 15. Smoke tests

**What it is:** A few quick checks of the most important things, right after a start. The name comes from electronics: switch it on, and see whether smoke comes out.

**Here:** Before a release, the workflow calls the new version's health check (`infra/health-event.json`). Afterwards, it asks the live site for its questions. To add: three browser tests at the new version's own address (see [Deploy](#deploy)). The start page opens, a quiz can be finished, and the history shows it.

**Tool:** Playwright, with the [tag](https://playwright.dev/docs/test-annotations) `@smoke`

### 16. Usability tests

**What it is:** Watch people use the site. They show what is unclear, and no program can do that.

**Here:** Five people who don't know the site share their screen in a call. Each gets three tasks, such as "practice a single topic", and thinks aloud, and nobody helps. Every place where two of them get stuck becomes a task. [Five are enough](https://www.nngroup.com/articles/why-you-only-need-to-test-with-5-users/), because after that, the same problems come up again.

**Tool:** A video call with a shared screen, such as FaceTime or Zoom, and a page with the three tasks. Maze is a well-known service for this, but its free plan doesn't cover live websites.

### 17. UI/UX tests

**What it is:** Checks what a page looks like, and whether everybody can use it: layout, contrast, keyboard, and screen reader.

**Here:** The browser tests in `frontend/e2e/` check the layout on a phone, and the keys. To add: a picture of each page, which a test compares with the approved one, so that no change of the look goes unnoticed. And axe, which looks for what shuts people out. Tried: it found no problem on the start page, in a quiz, and in the history, in both themes.

**Tool:** Playwright's [`toHaveScreenshot`](https://playwright.dev/docs/test-snapshots), and [`@axe-core/playwright`](https://playwright.dev/docs/accessibility-testing)

**Watch out:** A page looks a little different on a Mac than on Linux. So all the pictures must come from the same system, the one on GitHub.

### 18. Penetration tests

**What it is:** Attack your own site, to find its holes before somebody else does.

**Here:** ZAP has two scans. The *baseline scan* only looks, so it may visit the live site. The *full scan* attacks, so it only gets the production image on a laptop (`make run-image`).

**Tool:** [OWASP ZAP](https://www.zaproxy.org)

**Watch out:** Only test our own addresses, never those of WorkOS, Neon, or GitHub. AWS [allows it](https://aws.amazon.com/security/penetration-testing/) for our own API, but forbids floods of requests. What the scan finds goes to the owner, and not into this public repository.

### 19. Threat modeling

**What it is:** Not a test, but a drawing: where does data flow, and what could go wrong at each arrow? A list named STRIDE has six questions for that. Could somebody pretend to be another person, change data, deny what they did, read what isn't theirs, stop the site, or get more rights?

**Here:** One drawing with the browser, AWS, Neon, WorkOS, Honeycomb, and GitHub. The agents belong in it too, because they have access to a lot: what could one of them break by mistake? After that, each new feature that touches the accounts gets a short look at the drawing.

**Tool:** [OWASP Threat Dragon](https://www.threatdragon.com). It draws, asks these questions, and saves everything in one file.

**Watch out:** This repository is public. So the owner decides where that file is kept.

### 20. Performance tests

**What it is:** Measures how fast a whole page is for a visitor, on a simulated phone.

**Here:** Tried once with the live start page. Lighthouse gave it 97 of 100 points, and its biggest part was there after 2.3 seconds. It loads 208 KB of compressed JavaScript. To add: limits, so that a push that makes the site slower or bigger fails.

**Tool:** [Lighthouse CI](https://github.com/GoogleChrome/lighthouse-ci) for the speed, and [size-limit](https://github.com/ai/size-limit) for the JavaScript

**Watch out:** The points differ a little each time. So take the median of several runs, and leave some room.

## Deploy

The new version runs at AWS, but no visitor gets it. On this site, that moment lasts only seconds: the workflow calls the health check, and then moves the Lambda alias `live`, which decides what visitors get.

**What's missing is an address for the new version,** such as `next.langchain-quiz.com`. Behind it is a second alias, `next`. A deploy would point `next` at the new version, run its tests there, and only then move `live`. Most of this part builds on that. It costs next to nothing, because API Gateway and Lambda charge for each request. Nobody can sign in there, because WorkOS always leads back to the real address. That's fine: these tests run against the real database, and without an account they change nothing in it.

### 21. Integration tests

**What it is:** Checks that the real parts work together: our app, the real database, the real settings, and everything that AWS puts in front. There are no stand-ins.

**Here:** The health check before each release does this for the database. To add: some of our browser tests, run against `next`. They cover what no laptop has: API Gateway, Lambda, and the live site's own questions.

**Tool:** Playwright, started by `.github/workflows/ci.yml`

### 22. Tap compare

**What it is:** Send the same request to the old and the new version, and compare the two answers. The old version is the expected result, so nobody has to write one down.

**Here:** A script asks `live` and `next` for the same dozen addresses, and lists every difference in the status, the headers, and the JSON. After a cleanup of the code, the list must be empty. After a new feature, it shows exactly what has changed. Few things say more about an agent's work.

**Tool:** A small Python script with `httpx2`, which the backend uses already, and [DeepDiff](https://zepworks.com/deepdiff/)

**Watch out:** Leave out what always differs, such as the time.

### 23. Load tests

**What it is:** Many simulated visitors at once. How many can the site take, and what happens then: does it get slow, turn some away, or break?

**Here:** Two limits are known. API Gateway lets 20 requests a second through (`infra/api.tf`), and AWS lets this account answer only about ten at the same moment (task 4N). So 4N comes first, and then a test that climbs slowly to these limits. Until then, the production image on a laptop has to do.

**Tool:** [k6](https://grafana.com/docs/k6/latest/testing-guides/test-types/). Its guide is also the best place to learn about the kinds of load tests.

**Watch out:** On the live site, it takes room from real visitors, and uses up our free quotas. It also has to stay close to our own limits, because AWS forbids floods, even of your own site.

### 24. Shadowing

**What it is:** The new version gets a copy of the requests of real visitors. Its answers are thrown away. Only its errors and its speed count.

**Here:** API Gateway can't copy requests, but a script can repeat them: it takes the addresses that visitors asked for on the day before, and asks `next` for them. Honeycomb then shows both versions side by side. For that, API Gateway has to write a list. Today it has no log, because the usual one holds IP addresses, but one with only the method and the path would do. It brings little here, though: without an account, the browser asks for little more than the page and the questions.

**Tool:** API Gateway's [access log](https://docs.aws.amazon.com/apigateway/latest/developerguide/http-api-logging.html), and k6 to repeat it

**Watch out:** Only repeat `GET` requests, and never with a cookie. A repeated `POST` would change real data. A repeated session would sign the visitor out, because WorkOS accepts each refresh token only once.

### 25. Config tests

**What it is:** Settings break sites too. Cindy Sridharan says that changing them "can sometimes be more dangerous than a code change", and often no test looks at them.

**Here:** With an incomplete set of settings, the app doesn't start (`backend/bootstrap/settings.py`), and the health check notices that before a visitor does. To add: tests for `infra/`. Some are rules of our own, such as "the limit on requests is on". The others are the usual rules for security, which a scanner knows.

**Tool:** [`terraform test`](https://developer.hashicorp.com/terraform/language/tests) with a simulated AWS, so it needs no account, and [Checkov](https://www.checkov.io) as the scanner

### 26. Soak tests

**What it is:** Normal load, but for hours. It finds what grows slowly, such as memory or open connections.

**Here:** Lambda replaces its copies of the app after a while, so a small leak never gets far. One thing is worth a look: the app remembers the sessions that WorkOS has confirmed (`backend/shared/session.py`). So let the production image run on a laptop for two hours, with steady requests, and watch its memory.

**Tool:** k6, and [memray](https://bloomberg.github.io/memray/), which shows what fills the memory

## Release

Visitors get the new version, but not all of them at once. On this site they do, because the alias `live` moves in one step. If something is wrong, everybody has it until somebody notices.

### 27. Canarying

**What it is:** A few visitors get the new version first. If it makes more errors than the old one, they go back, and the others never notice. Miners once took canaries along, because the birds felt the gas first.

**Here:** Lambda can do it: `live` gives 10% of the requests to the new version, and the rest to the old one. Our workflow would set that, wait, look at the errors (28), and then go on or go back.

**Tool:** AWS Lambda's [weighted alias](https://docs.aws.amazon.com/lambda/latest/dg/configuring-alias-routing.html), set by `.github/workflows/ci.yml`

**Watch out:** Lambda chooses a version for each *request*, not for each visitor. So a page from the new version can ask the old one for its JavaScript. The old one doesn't have it, and the visitor sees an empty page. Before the first canary, these files need a place outside of the versions, such as an S3 bucket. And with few visitors, 10% is only a handful of requests, so the tests at `next` say more.

### 28. Monitoring a release

**What it is:** Watch a few numbers while visitors move to the new version, such as errors and slow answers. Compare them with the old version at the same moment, not with yesterday.

**Here:** Every trace already says which version sent it (`service.version`), and each deploy is a line on Honeycomb's graphs. To add: after each step, the workflow asks AWS for the errors of both versions. If the new one is worse, it goes back by itself.

**Tool:** Amazon CloudWatch, which counts the errors of each version (`ExecutedVersion`), and Honeycomb to find out why. The workflow can't ask Honeycomb itself, because that takes the Enterprise plan.

**Watch out:** Lambda counts only crashes and timeouts. A `500` that the app sends itself looks like a success, unless the adapter between the two has the setting `AWS_LWA_ERROR_STATUS_CODES`. Without it, the workflow would miss most errors.

### 29. Traffic shaping

**What it is:** Decide how much traffic goes where. For a release, that's 10%, then 50%, and then 100%, with a look at the numbers in between. For protection, it's a limit, so that nobody can use up everything.

**Here:** The limit is there (`infra/api.tf`). The steps come with the canary.

**Tool:** The weights from 27, and API Gateway's limits. AWS CodeDeploy has such steps ready-made, but our own workflow already does the release.

### 30. Feature flagging

**What it is:** New code goes live switched off. Later, a switch turns it on, first for the owner, then for some, and then for all. If it misbehaves, switch it off again, without a deploy.

**Here:** For bigger features, such as the study coach. The API would fetch the switches and pass them on, so that no visitor's browser has to contact another company.

**Tool:** [GrowthBook](https://www.growthbook.io), with its packages for React and Python. It's open source, free for up to three people, and also does 37.

**Watch out:** Each switch means one more version of the site that has to work. Once a feature is on for everybody, remove its switch.

### 31. Exception tracking

**What it is:** Collects each crash with its place in the code, puts equal ones together, and reports every new kind once.

**Here:** Most crashes already reach Honeycomb, from the API and from the browser, but nothing groups or reports them. One kind is missing. Tried: if a page crashes while React draws it, only React Router's `onError` hears of it, and we don't use that yet. It's a small first step, and it needs no new tool.

**Tool:** [Sentry](https://sentry.io), with `@sentry/react` and `sentry-sdk`. Its free plan is for one person, and 5,000 errors a month.

**Watch out:** One more company would hear from visitors' browsers. So nothing personal may be in it, and the About page has to say it.

## After the release

Everybody has the new version, and uses it in ways that no test has thought of.

### 32. Teeing

**What it is:** Shadowing after the release. A copy of the real requests goes to a second place, where somebody can stop the app, look inside, and try things, while no visitor has to wait.

**Here:** For a problem that only real requests show: repeat the list from 24 with the production image on a laptop, and a debugger or a profiler attached. So it comes almost for free with 24.

**Tool:** k6, and `make run-image`

### 33. Profiling

**What it is:** Shows in which function the time goes. A trace says that our code took 700 of a request's 800 milliseconds. A profile says where.

**Here:** The best subject is the start: each new copy on Lambda loads all of its packages before its first answer. Tried on a laptop: that takes about a second, and the profile shows each package's part of it.

**Tool:** [pyinstrument](https://pyinstrument.readthedocs.io) for the backend, and the Performance panel in Chrome for the browser

### 34. Logs/events

**What it is:** The app writes down what it does. The best form is one *event* for each request, with everything about it in one place: which route, how long, which version, and how it ended. Ten lines of text about the same request are much harder to search.

**Here:** We have it. Each request is such an event in Honeycomb, with details of our own ([observability.md](../plan/spec/observability.md)). What the app prints stays in CloudWatch for 30 days.

**Tool:** [OpenTelemetry](https://opentelemetry.io), Honeycomb, and Amazon CloudWatch

### 35. Chaos testing

**What it is:** Break something on purpose, and see whether the site copes as planned.

**Here:** `backend/shared/fault_injection.py` already makes chosen routes slow or broken. To add: faults *between* the app and its database, such as a slow connection, or one that breaks off halfway. Then a test can check one of the site's promises: without an account, nobody notices that the database is gone. On the live site, this is a game day (7F and 7G, on hold).

**Tool:** [Toxiproxy](https://github.com/Shopify/toxiproxy) in a test. On the live site, [AWS Fault Injection Service](https://aws.amazon.com/fis/) can break Lambda functions, for $0.10 a minute.

### 36. Monitoring

**What it is:** Something looks at the site day and night, and says when it's broken. It has to sit outside, because a site that is down can't report that.

**Here:** That's 7E, which is on hold with all of the alerts. Once an hour, a robot would open the site and answer a question. Every five minutes, it would ask for the start page. It wouldn't ask for `/api/health`, because that keeps the database awake, and its free hours are limited.

**Tool:** [Checkly](https://www.checklyhq.com), which runs Playwright tests. Its free plan has 1,000 visits with a browser, and 10,000 plain requests a month.

**Watch out:** A schedule on GitHub isn't reliable enough for this. Our first nightly copy of the database started 8 hours late.

### 37. A/B tests

**What it is:** Half of the visitors get version A, the other half get B, and the numbers decide. It doesn't test the code, but the idea.

**Here:** A question for it: do more people finish their quiz if each explanation is open from the start? Today, it opens with a click.

**Tool:** GrowthBook, as in 30

**Watch out:** It takes many visitors. To see a rise from 50% to 55%, each half needs about 1,600 of them. So for now, it's only practice.

### 38. Tracing

**What it is:** Follows one action through all parts of a system, and shows how long each of them took.

**Here:** We have it: from the click in the browser, through the API, to the query in the database, all in one picture.

**Tool:** OpenTelemetry and Honeycomb

### 39. Dynamic exploration

**What it is:** Ask the live site a question that nobody had thought of, such as "do all the slow requests come from one browser?", and get the answer without a new deploy.

**Here:** Our traces have the details for that. Honeycomb is made for such questions: its BubbleUp shows what the strange requests have in common. What's missing is 4K, which lets agents ask too. Then the agent that made a change can see for itself how it does on the live site.

**Tool:** Honeycomb, and its MCP server for agents. The free plan has both.

### 40. Real user monitoring

**What it is:** How fast the site is for real visitors, on their own phones and networks. 20 only simulates one.

**Here:** We have the numbers: each browser sends Google's [Web Vitals](https://web.dev/articles/vitals) to Honeycomb. What's missing is a goal, such as "for three of four visitors, the page is there within 2.5 seconds", and somebody who checks it after each release.

**Tool:** `@honeycombio/opentelemetry-web`

### 41. Auditing

**What it is:** A record of who did what, and when, that nobody can change afterwards. After an incident, it says what really happened. With agents, it also says which of them did it.

**Here:** Git has this for the code, and its commits name the agent that helped. AWS keeps every change to the account for 90 days. To add: a signed proof that our workflow built the live image, and from which commit.

**Tool:** Git, [AWS CloudTrail](https://docs.aws.amazon.com/awscloudtrail/latest/userguide/view-cloudtrail-events.html), and GitHub's [artifact attestations](https://docs.github.com/en/actions/concepts/security/artifact-attestations) (`actions/attest`)

### 42. On-call experience

**What it is:** When the site breaks at night, somebody is responsible. Whoever gets woken up by their own code builds it differently, and each incident ends with a lesson that becomes a test.

**Here:** It's on hold, by the owner's decision ([on-call.md](../plan/spec/on-call.md)). What works without it: two runbooks in `docs/runbooks/`, and a rollback that can be started on a phone.

**Tool:** PagerDuty, which has no free plan any more, or ilert, which has one. 4F compares them, if the owner comes back to it.

## In which order

Nobody needs all of them. Cindy Sridharan said in her talk: "I don't think anyone here, at least anyone that I know of, does all forms of testing." Lauren Tan gives the order: first turn corrections into rules, then give agents a way to check their own work, and only then let them ship by themselves. Her warning is "Don't automate a bad loop".

This site has many rules already, so it can start with the tests:

| | Step | Techniques |
|---|---|---|
| | Here already | 1, 2, 3, 14, 34, 38 |
| 1 | **Tests that deserve trust** | 8, 5, 4, 9 |
| 2 | **Rules instead of reading** | 12, 7, 11, 25, 17, 20 |
| 3 | **Sentences that the owner approves** | 13 |
| 4 | **A look before the visitors:** first the address `next`, and 4N before the load tests | 21, 15, 22, 23 |
| 5 | **Release in steps:** first a place for the files outside of the versions | 31, 27, 28, 29, 30 |
| 6 | **Ask the live site** | 39, 40, 33, 35, 41 |
| 7 | **People** | 19, 18, 16 |
| | Mostly to learn, because the site is small | 6, 10, 24, 26, 32, 37 |
| | On hold | 36, 42 |

**If it could only be five,** these do the most for code that nobody reads: mutation tests (8), sentences that the owner approves (13), browser tests at `next` (21), tap compare (22), and agents that look at the live site (39).

## From here to a task

When the owner picks one, an agent plans it as [plan/TEMPLATE.md](../plan/TEMPLATE.md) says, with one tool, and one part of the code to start with. It looks the tool up again first, because prices and versions on this page are from January 1, 2027.

## Sources

- Lauren Tan, "All Code Is Slop (Except Mine)", November 2026: [video](https://www.youtube.com/watch?v=O_zcc6Xl12g) and [transcript](https://ai.engineer/talks/O_zcc6Xl12g-all-code-is-slop-except-mine)
- Cindy Sridharan, the chart: her post on X of November 5, 2026 (@copyconstruct)
- Cindy Sridharan, [her talk about the same chart](https://launchdarkly.com/blog/testing-microservices-a-sane-approach-pre-production-in-production/) from 2018, which explains most of its words
