# 4G: Fault injection for game days

**Needs:** 1D, 1F
**Implements:** plan/spec/on-call.md ("Game days")
**Who:** agent

## Goal
One setting can make chosen API routes fail or become slow, so the owner can practice handling an incident without writing broken code. It is off by default and does nothing when it isn't set.

## Read first
- Completion notes of 1D and 1F, and of 4B if it is done (it also changes `create_app`)
- `backend/hosts/web.py`, `backend/shared/telemetry.py`, `backend/bootstrap/settings.py`

## The setting
`FAULT_INJECTION` is a list of `<path>=<fault>`, separated by commas:

| Example | Effect |
|---|---|
| `/api/question-bank=error` | the route crashes, and the visitor gets a `500` |
| `/api/question-bank=slow:5` | the route answers normally, 5 seconds later |
| `/api/question-bank=slow:5,/api/health=error` | both |

Anything that can't be read stops the app when it starts, with a message that names the entry. A typo must not look like a drill in which nothing breaks.

## Steps
1. Create `backend/shared/fault_injection.py`:
   - `parse_faults(setting: str) -> dict[str, Fault]`, where `Fault` is a frozen dataclass with `kind` (`error` or `slow`) and `seconds`. An empty setting gives an empty dict. Paths must start with `/api/`. It raises `ValueError` for anything else.
   - `FaultInjection(app, faults)`, a plain ASGI middleware. When a request's path has a fault, it first calls `set_attributes({"fault.injected": fault.kind})`. Then it raises `InjectedFault` for `error`, or waits with `asyncio.sleep` for `slow` and carries on. Raising an exception is better than returning a `500`, because the trace then looks like a real crash.

   `set_attributes` marks these requests in Honeycomb as `app.fault.injected`, so nobody later mistakes a drill for a real problem.
2. Add `fault_injection: str = ""` to `Settings`. In `bootstrap/web.py`, pass `parse_faults(settings.fault_injection)` to `create_app` as a new parameter, `faults`, which is empty by default. `create_app` adds the middleware only if there are faults, so normal requests don't pass through it at all.
3. Log one warning at startup when faults are active, naming them.
4. Write `shared/test_fault_injection.py`:
   - `parse_faults`: empty, one, two, and the errors (a path outside `/api/`, an unknown fault, `slow` without a number)
   - a route with `error` gives a `500`, and other routes still work. Use `TestClient(app, raise_server_exceptions=False)`.
   - a route with `slow:0.1` answers correctly, at least 0.1 seconds later
   - with tracing on, the request's span has `app.fault.injected`, `http.route` and the status `500`. The alert in 4H looks for the last two, so a drill must produce them.
5. Add the setting to `backend/.env.example` with an empty value, and the attribute to plan/spec/observability.md.

## Out of scope
- Switching it on in production (4J)
- Faults in the database, the frontend or a deploy (7F, 7G)

## Done when
- `make check` passes.
- With `FAULT_INJECTION=/api/question-bank=error make dev-backend` in the background, `curl -s -o /dev/null -w '%{http_code}\n' localhost:8000/api/question-bank` prints `500`, while `/api/health` still answers `200`. Stop the server afterwards.
- With `FAULT_INJECTION=nonsense`, the server doesn't start, and says why.
- Without the setting, everything works as before.

## Completion notes
- `create_app` calls `inject_faults(app, faults)` in `shared/fault_injection.py`, which adds the middleware and logs the warning.
- **A path that no route has also stops the app,** e.g. `/api/question-bnak=error`. The steps didn't ask for this check, but `parse_faults` can't see such a typo, and the drill would then break nothing. Two faults for one path are an error too.
- **A path must match exactly.** So a fault can't cover a route with an ID in its path, such as the one for a single attempt in 6F.
- `make dev-backend` logs the warning twice, because `fastapi dev` loads the app in two processes. The production server logs it once.
- **For 4H:** tried with the production server and the real frontend. A new visitor's browser gets a `500` four times and then, after about 7 seconds, says "The questions couldn't be loaded." So one visitor is enough for the alert's threshold of 3. Someone who has been there before can still start a quiz.
- **For 4J:** in production, keep `slow` well below 29 seconds. After that, Lambda stops the request before its trace is sent (not tried), so no alert could see it.
- The tests fail for each of 11 deliberate mistakes, such as a fault that is ignored or a trace without the mark.
