from pathlib import Path

import httpx2
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from opentelemetry.sdk.trace import ReadableSpan, TracerProvider
from opentelemetry.sdk.trace.export import SimpleSpanProcessor
from opentelemetry.sdk.trace.export.in_memory_span_exporter import InMemorySpanExporter
from opentelemetry.trace import SpanKind
from sqlalchemy.orm import sessionmaker

from conftest import FakeWorkOS
from hosts.web import create_app
from shared.deps import AppDeps
from shared.session import SignInDeps, UserSession
from shared.telemetry import instrument_app

SESSION = UserSession(
    user_id="user_1", session_id="session_1", email="you@example.com", refresh_token="refresh_1"
)
# WorkOS doesn't know its token.
ENDED = SESSION.model_copy(update={"refresh_token": "refresh_0"})


def make_app(sign_in: SignInDeps | None) -> FastAPI:
    deps = AppDeps(
        # It has no database, so a query would fail.
        session_factory=sessionmaker(),
        app_env="test",
        app_version="test",
        content_dir=Path("unused"),
        sign_in=sign_in,
    )
    return create_app(deps)


def ask(
    workos: FakeWorkOS,
    session: UserSession | None,
    remembered: str | None = None,
    status: int = 200,
) -> tuple[object, list[ReadableSpan]]:
    """The answer, and the request's trace. `remembered` is the account that the page remembers."""
    exporter = InMemorySpanExporter()
    provider = TracerProvider()
    provider.add_span_processor(SimpleSpanProcessor(exporter))
    sign_in = workos.make_deps(provider)
    app = make_app(sign_in)
    instrument_app(app, provider)
    headers = {"Cookie": f"session={session.seal(sign_in.cookie_key)}"} if session else {}
    if remembered is not None:
        headers["X-User-Id"] = remembered
    response = TestClient(app).get("/api/me", headers=headers)
    assert response.status_code == status
    return response.json(), list(exporter.get_finished_spans())


def test_gives_the_signed_in_user(workos: FakeWorkOS) -> None:
    answer, _ = ask(workos, SESSION)
    assert answer == {"user": {"id": "user_1", "email": "you@example.com"}}


def test_a_visitor_without_an_account_costs_no_other_request(workos: FakeWorkOS) -> None:
    answer, trace = ask(workos, None)
    assert answer == {"user": None}
    assert workos.requests == []
    # A call or a query would have a span of its own.
    assert SpanKind.CLIENT not in [span.kind for span in trace]


def test_the_trace_knows_the_user_only_by_their_id(workos: FakeWorkOS) -> None:
    _, trace = ask(workos, SESSION)
    [server] = [span for span in trace if span.kind is SpanKind.SERVER]
    assert (server.attributes or {})["app.user.id"] == "user_1"
    everything = "\n".join(span.to_json() for span in trace)
    for secret in ("you@example.com", "refresh_", "session_1", "sk_test"):
        assert secret not in everything


@pytest.mark.parametrize("session", [None, ENDED])
def test_a_page_learns_that_the_account_it_remembers_was_deleted(
    workos: FakeWorkOS, session: UserSession | None
) -> None:
    # Only the session is over.
    assert ask(workos, session, "user_1")[0] == {"user": None}

    workos.deleted.add("user_1")
    assert ask(workos, session, "user_1")[0] == {"user": None, "deleted": True}


def test_it_says_nothing_about_other_accounts_while_somebody_is_signed_in(
    workos: FakeWorkOS,
) -> None:
    workos.deleted.add("user_2")
    answer, _ = ask(workos, SESSION, "user_2")
    assert answer == {"user": {"id": "user_1", "email": "you@example.com"}}
    assert len(workos.requests) == 1


@pytest.mark.parametrize(
    "remembered", ["", "nonsense", "user_", "user_1/../user_2", "..", "user_" + 60 * "1"]
)
def test_workos_is_asked_only_about_ids_of_its_users(workos: FakeWorkOS, remembered: str) -> None:
    assert ask(workos, None, remembered)[0] == {"user": None}
    assert workos.requests == []


def test_while_sign_in_is_off_an_account_is_only_signed_out() -> None:
    response = TestClient(make_app(None)).get("/api/me", headers={"X-User-Id": "user_1"})
    assert response.json() == {"user": None}


@pytest.mark.parametrize("session", [None, ENDED])
# A 404 without a code isn't about the user.
@pytest.mark.parametrize("answer", [503, 404])
def test_if_workos_does_not_say_it_the_page_has_to_ask_again(
    workos: FakeWorkOS, session: UserSession | None, answer: int
) -> None:
    def respond(request: httpx2.Request) -> httpx2.Response:
        return httpx2.Response(answer) if request.method == "GET" else workos.answer(request)

    workos.respond = respond
    ask(workos, session, "user_1", status=503)
