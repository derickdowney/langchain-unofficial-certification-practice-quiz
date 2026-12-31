# Backend

The API and two commands for the questions: Python 3.14, FastAPI, SQLAlchemy 2, managed by uv.

- **Tests of one slice:** `uv run --directory backend pytest features/get_health`. **Everything:** `make check-backend`. Both need Postgres (`make db-up`).
- **A new package:** `uv add <name>`, or `uv add --dev <name>` for a tool. Commit `uv.lock` with it.

## Where code goes

| Path | What it holds |
|---|---|
| `features/<verb_noun>/` | One slice per user action. `get_health/` is the smallest one to copy |
| … `handler.py` | Pure logic and the slice's own types. A class named after the slice (`GetHealth`) gets its dependencies through `__init__` |
| … other names | More pure logic, if the handler gets too long: `import_questions/content.py` |
| … `db.py` | Its queries: plain functions that take a `Session` |
| … `web.py` | `make_router(deps)`, and the Pydantic models of its requests and responses, unless the handler works with them |
| … `cli.py` | `register(subparsers, deps)` |
| … `test_<file>.py` | The tests of each of these files |
| `shared/` | What every slice may use: `models.py` (all tables), `attempts.py` (the quizzes in an account), `grading.py`, `telemetry.py`, `result.py`, … |
| `hosts/` | Registers the slices, one line each. `web.py` puts every route under `/api` |
| `bootstrap/` | Connects everything. `settings.py` is the only file that reads the environment |

`test_architecture.py` fails if a slice imports another one, if `shared/` imports a slice, or if a file other than `cli.py`, `db.py` and `web.py` uses argparse, FastAPI or SQLAlchemy.

## Code

- **A handler returns `Ok` or `Err`** (`shared/result.py`) for what it expects, such as "not found". The adapter turns an `Err` into a status or an exit code. Exceptions are for bugs and outages.
- **A route that needs the user** takes `Depends(make_require_user(deps.sign_in))`, or `make_optional_user` if it also answers visitors without an account (`shared/session.py`). It must return a model or nothing: with a `Response` of its own, FastAPI would drop the cookie and `no-store`.
- **Annotate every function outside the tests:** Pyrefly checks them. If a package has no types, add its `types-<package>`. Silence an import only if there is none, and say why.
- **Every folder needs an `__init__.py`.** Without it, pytest can't tell the `test_handler.py` files apart.

## Database

- **Models have no `relationship()`:** queries join on the ids.
- **To change the schema:** edit `shared/models.py`, run `make migration name="..."`, read and fix the new file, then `make migrate`. "Line too long" is harmless. A test compares models and migrations.
- **The old code still runs while a deploy migrates.** So only add. To rename or drop something, stop using it first, and change the schema in a later push.
- **Before you change or delete saved quizzes,** run the workflow `copy-database.yml` by hand.
- **`question_revisions` is append-only,** because saved results point at its rows. The database doesn't enforce that.
- **Nothing may outlast its transaction,** such as a `SET` or a session's lock: a pooler can give the next one another connection.
- **Numbers, lists and texts in a request need a limit** in its model, as in `shared/attempts.py`. What doesn't fit its column is a crash, not a refusal.

## Settings and secrets

- A new setting goes in `bootstrap/settings.py` and, without a real value, in `.env.example`.
- In production, secrets come from Parameter Store, `/langchain-quiz/production/<NAME>`. The other settings are in `infra/lambda.tf`.
- **Signing in is on with all four `WORKOS_` values,** and off with none. The owner's `.env` has those of WorkOS's Staging. To sign in without an account, start `make dev-workos`, `make dev-backend workos=emulator` and `make dev-frontend`, and open http://localhost:5173/api/sign-in as `you@example.com`.
- **Import `workos` and `jwt` inside a function.** They take 0.3 seconds to load, and every start would wait for them.
- **Every push deploys.** If the backend can't start without a new setting, its production value must exist before the push: say so in your report. A default that is safe in production is better.

## Tests

- They run in random order. To repeat a failure: `uv run --directory backend pytest -p randomly --randomly-seed=<seed>`.
- `db_session` (`conftest.py`) rolls back after each test, commits too. `hosts/test_web.py` tests the whole app, and `import_questions/test_cli.py` a command that commits.
- They never read `content/`, because it keeps changing.
- **The fixture `workos`** (`conftest.py`) answers the real SDK instead of WorkOS. `workos.make_deps()` is for `AppDeps(sign_in=…)`, `workos.respond` changes the answer, and `workos.requests` has what was asked. To be signed in, a test sends the cookie `session` from `UserSession(…).seal(sign_in.cookie_key)`.
- **For quizzes in an account,** `conftest.py` has `api` (signed in as `user_1`), `open_api` (as anybody), `bank` (three questions), `make_quiz` and `saved_quizzes`. With two connections at once, use `committed_bank`: `db_session` never commits.

## Telemetry

- Requests, queries and outgoing calls are traced already. Add what matters with `set_attributes` (`shared/telemetry.py`), and list it in [observability.md](../plan/spec/observability.md).
- A URL's query string ends up in the traces, so nothing personal or secret may be in one. Only addresses below `/api/sign-in` are left out.

## Shared with the frontend

- **Grading** is in `shared/grading.py` and `frontend/src/shared/grading.ts`. Change `frontend/src/shared/grading-cases.json` first: both are tested against it.
- **The question bank's JSON:** if its shape changes, raise `BANK_FORMAT` in `get_question_bank/handler.py` and in `frontend/src/shared/question_bank/bank.ts`.
- **An unknown `/api/...` address** answers 404 to code, but the app's page to a browser. So a route that isn't registered gives no error in a browser: it shows the app, with React Router's "404 Not Found".
