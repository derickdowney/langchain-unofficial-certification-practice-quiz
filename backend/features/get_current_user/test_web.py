from pathlib import Path

from fastapi.testclient import TestClient
from opentelemetry.sdk.trace import ReadableSpan, TracerProvider
from opentelemetry.sdk.trace.export import SimpleSpanProcessor
from opentelemetry.sdk.trace.export.in_memory_span_exporter import InMemorySpanExporter
from opentelemetry.trace import SpanKind
from sqlalchemy.orm import sessionmaker

from conftest import FakeWorkOS
from hosts.web import create_app
from shared.deps import AppDeps
from shared.session import UserSession
from shared.telemetry import instrument_app

SESSION = UserSession(
    user_id="user_1", session_id="session_1", email="you@example.com", refresh_token="refresh_1"
)


def ask(workos: FakeWorkOS, session: UserSession | None) -> tuple[object, list[ReadableSpan]]:
    """The answer, and the request's trace."""
    exporter = InMemorySpanExporter()
    provider = TracerProvider()
    provider.add_span_processor(SimpleSpanProcessor(exporter))
    sign_in = workos.make_deps(provider)
    deps = AppDeps(
        # It has no database, so a query would fail.
        session_factory=sessionmaker(),
        app_env="test",
        app_version="test",
        content_dir=Path("unused"),
        sign_in=sign_in,
    )
    app = create_app(deps)
    instrument_app(app, provider)
    headers = {"Cookie": f"session={session.seal(sign_in.cookie_key)}"} if session else {}
    response = TestClient(app).get("/api/me", headers=headers)
    assert response.status_code == 200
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
