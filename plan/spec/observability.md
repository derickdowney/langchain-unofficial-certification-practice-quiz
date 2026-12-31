# Observability

- The browser and the backend both send OpenTelemetry traces to Honeycomb.
- Each user action produces one trace across the browser, the API and the database. W3C trace context headers link the parts together.
- Spans carry custom attributes, whose names all start with `app.`:
  - the quiz mode, the quiz settings and the number of questions
  - the score
  - the question bank version
  - whether the visitor is signed in
  - the app version
- Telemetry contains no personal data: no names, no emails, no IP addresses, and no text that someone typed. The tracing library records the caller's IP address, and the whole address of a request. So `shared/telemetry.py` overwrites the first, and also the second for a sign-in, because WorkOS adds a one-time code to it. A signed-in user is only an internal ID, `app.user.id`.
- SLOs, alerts (triggers) and a board for each journey are on hold, with all of phase 7 (see [on-call.md](on-call.md)). They would cover the main user journeys, within the limits of the Honeycomb plan (see "Honeycomb plan limits" below):
  - loading the question bank
  - finishing a quiz, in either mode
  - saving an attempt
  - signing in
- Development and production use separate Honeycomb environments.

## Looking at traces
- **The account is in the US region:** https://ui.honeycomb.io, and the API at https://api.honeycomb.io. Its environments are `development` and `production`.
- **Each environment has two datasets:** `langchain-quiz-api` for the backend, and `langchain-quiz-web` for the browser. What a visitor does in a quiz is in the second one. In the first, only the requests that save a quiz to an account have `app.quiz.` attributes.
- **The backend's attributes have their older names:** `http.route`, `http.status_code`, `db.system` and `db.statement`. Use these in queries and alerts.
- **Only addresses with `/api/` are traced,** so a broken file of the frontend never shows up.
- **Every deploy and every rollback is a marker** in `production`: a vertical line on the graphs of both datasets, with a link to the commit, or to the rollback's run on GitHub. Only a new version of the app gets one, and not a change of the questions.
- **To find one request again,** send it with a `traceparent` header and a trace ID that you chose, then filter by `trace.trace_id`. A missing root span is normal then.
- **A new span or attribute is done once someone has seen it there.** Agents have no access yet (4K), so ask the owner to look.

## Honeycomb plan limits
Checked in December 2026 on honeycomb.io/pricing:
- **Free:** 2 triggers and no SLOs.
- **Pro** (from $150 a month): 100 triggers and 2 SLOs. More need the Enterprise plan.

The project uses the Free plan. The first alert (4H) would use one of its two triggers. The four SLOs listed above don't fit it, and only two fit Pro, so phase 7 would start with choosing the plan (7H).

## Telemetry setup
- **Backend:** the OpenTelemetry Python SDK automatically instruments FastAPI, SQLAlchemy and outgoing HTTP calls. Custom spans and attributes come from a small helper in `shared/`. Data goes to Honeycomb over OTLP. In production the backend runs on Lambda, which pauses it between requests, so it sends its traces before each response ends (`FlushTelemetry`).
- **Frontend:** Honeycomb's OpenTelemetry Web SDK (`@honeycombio/opentelemetry-web`) traces page loads, fetch calls, user interactions and Core Web Vitals, and passes trace context to the backend.
- Keys come from environment variables and are never committed. The browser uses a write-only ingest key. An OpenTelemetry Collector can be added in front later.

### Spans for what visitors do in a quiz
The quiz runs in the browser without calling the API, so the frontend records these itself. Only `app.quiz.id`, a random ID made for each quiz, ties a quiz's spans together. They aren't in one trace.

| Span | When | Attributes |
|---|---|---|
| all three | | `app.quiz.id`, `app.quiz.mode`, `app.quiz.order`, `app.quiz.topics`, `app.quiz.tags`, `app.quiz.only`, `app.quiz.max_questions`, `app.quiz.question_count`, `app.bank.version`, `app.user.signed_in` |
| `quiz.start` | "Start quiz" is clicked, or Enter starts it | |
| `quiz.answer` | an answer is submitted, unless it doesn't count because another tab already had one. If another device had one, the page doesn't know yet, and records it | `app.question.id`, `app.question.revision_id`, `app.question.type`, `app.question.section`, `app.answer.correct` |
| `quiz.finish` | "See results", once for each quiz | `app.quiz.correct_count`, `app.quiz.score_percent` |

- `app.quiz.mode` is `practice` or `exam`.
- `app.quiz.order` is `shuffled` or `by_topic` in Practice Mode, and always `shuffled` in an exam. Until task 5AK, it was `by_section` in an exam.
- `app.quiz.topics` is `all`, or the chosen topics' paths, e.g. `Course A → Module 1 → MCP; Course A → Module 1 → Tools`. Until task 5AK, a module could stand for all of its topics. In an exam, `all` means that every topic was ticked.
- `app.quiz.tags` is `all`, or the chosen tags from A to Z, e.g. `cli; mcp`. An exam has no choice of tags.
- `app.quiz.only` is `missed` if the quiz asks only questions that the visitor got wrong before, and `all` otherwise.
- `app.quiz.max_questions` is the most questions the visitor asked for. It is left out without a limit, because a column in Honeycomb holds one type.
- `app.user.signed_in` is `true` or `false`. The browser never sends who it is.

### Feedback on a question
`question.feedback` is recorded when a visitor opens the form for feedback on GitHub, with `app.question.id`, `app.question.revision_id`, and `app.user.signed_in`. Nothing here says whether they sent it. Many of these spans and few issues with the label `quiz question` would mean that the form puts people off.

### The minigame
`game.finish` is recorded at the end of each game, with `app.game.score` and `app.user.signed_in`. It has no quiz attributes, because the game isn't a quiz. Each jump also sends the `click` spans that the SDK records for every click, and for every key that presses a control.

### Signing in
The main span of `GET /api/sign-in/callback` has `app.sign_in.outcome`:

| Value | What happened |
|---|---|
| `signed_in` | A session has started. Only then the span has `app.user.id`, WorkOS's ID of the user |
| `cancelled` | The visitor gave up, for example on GitHub's page |
| `not_started_here` | Another browser started this sign-in, or it's more than an hour old, or its address was opened twice |
| `failed` | Something is broken: WorkOS refused the code, didn't answer within five seconds, or sent another error. If the backend asked WorkOS, that call has a span of its own, with the status |

`http.url` and `http.target` say `redacted` for every address below `/api/sign-in`. Someone who closes WorkOS's page leaves no trace of it.

**After that, `app.user.id` is on the main span of every request that needs to know the user,** and of `POST /api/sign-out`. About every five minutes, such a request asks WorkOS whether the session still counts, and that call has a span of its own. If its status is 400, the session is usually over, and the visitor is signed out. After any other failure the request answers 503, and they stay signed in.

**When a session is over, `GET /api/me` also asks WorkOS for the user,** to find out whether the account was deleted. If it was, that call has the status 404, which is no fault. So has a second try to delete it.

### The quizzes in an account
The main span of `POST /api/attempts` and of `POST /api/attempts/{id}/answers` has:
- `app.quiz.id`, the same ID as on the quiz's spans from the browser
- `app.quiz.mode` and `app.quiz.question_count`, as in the browser
- `app.quiz.answer_count`: how many questions have an answer in the account now, whatever was sent

A request that is refused has at most the ID. With the status 413, the account is full ([history.md](history.md#in-an-account)), which is no fault.

The main span of `GET /api/attempts` has `app.attempts.count`: how many quizzes the account has, finished or not. A page sends it once for each page load, and again when another device was faster.

**`quiz.refused`** comes from the browser, when the server won't take a quiz, whatever happens: a 4xx other than 401, 408, 413 and 429. Then the page gives that quiz up, so each of these spans is a bug. It has `app.quiz.id`, `app.response.status` and `app.user.signed_in`. A quiz that is refused while it [moves into an account](history.md#from-the-browser-into-an-account) stays in the browser instead, so it can have several of them.

### Requests that fail on purpose
During a game day ([on-call.md](on-call.md)), the setting `FAULT_INJECTION` makes chosen API routes crash or answer late. The main span of each such request has `app.fault.injected`, which is `error` or `slow`. No other span has it, so nobody takes a drill for a real problem later.
