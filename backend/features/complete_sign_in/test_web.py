import json
from collections.abc import Callable
from http.cookies import SimpleCookie
from pathlib import Path
from typing import Any

import httpx2
import pytest
from fastapi.testclient import TestClient
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import SimpleSpanProcessor
from opentelemetry.sdk.trace.export.in_memory_span_exporter import InMemorySpanExporter
from opentelemetry.trace import SpanKind
from sqlalchemy.orm import sessionmaker

from conftest import FakeWorkOS
from hosts.web import create_app
from shared.deps import AppDeps
from shared.result import Ok
from shared.session import UserSession
from shared.telemetry import instrument_app

CALLBACK = "/api/sign-in/callback?state=the-state&code=the-code"
STARTED = {"Cookie": "sign-in=the-state.the-verifier"}


class Site:
    """The app with its tracing, and what one request to it did."""

    def __init__(self, workos: FakeWorkOS | None) -> None:
        self.exporter = InMemorySpanExporter()
        provider = TracerProvider()
        provider.add_span_processor(SimpleSpanProcessor(self.exporter))
        self.sign_in = workos.make_deps(provider) if workos else None
        deps = AppDeps(
            session_factory=sessionmaker(),
            app_env="test",
            app_version="test",
            content_dir=Path("unused"),
            sign_in=self.sign_in,
        )
        app = create_app(deps)
        instrument_app(app, provider)
        self.client = TestClient(app, follow_redirects=False)

    def get(self, address: str, headers: dict[str, str]) -> tuple[str, SimpleCookie]:
        """Where it leads, and the cookies that it sets."""
        response = self.client.get(address, headers=headers)
        assert response.status_code == 302
        cookies = SimpleCookie()
        for header in response.headers.get_list("set-cookie"):
            cookies.load(header)
        return response.headers["location"], cookies

    def recorded(self) -> dict[str, Any]:
        """Our own attributes on the request's span."""
        [span] = [s for s in self.exporter.get_finished_spans() if s.kind is SpanKind.SERVER]
        return {k: v for k, v in (span.attributes or {}).items() if k.startswith("app.")}


def test_a_code_from_workos_becomes_a_session(workos: FakeWorkOS) -> None:
    site = Site(workos)
    location, cookies = site.get(CALLBACK, STARTED)

    assert location == "/?sign-in=done"
    assert site.sign_in is not None
    session = UserSession.unseal(cookies["session"].value, site.sign_in.cookie_key)
    assert session == UserSession(
        user_id="user_1",
        session_id="session_1",
        email="you@example.com",
        refresh_token="refresh_1",
    )
    assert site.recorded() == {"app.sign_in.outcome": "signed_in", "app.user.id": "user_1"}

    # WorkOS has just confirmed it, so there's only the one request.
    assert site.sign_in.sessions.check(session) == Ok(session)
    [request] = workos.requests
    asked = json.loads(request.content)
    assert (asked["code"], asked["code_verifier"]) == ("the-code", "the-verifier")


def test_a_started_sign_in_counts_once(workos: FakeWorkOS) -> None:
    _, cookies = Site(workos).get(CALLBACK, STARTED)
    assert cookies["sign-in"]["max-age"] == "0"


def refuse(request: httpx2.Request) -> httpx2.Response:
    return httpx2.Response(400, json={"error": "invalid_grant", "error_description": "the-code"})


def hang(request: httpx2.Request) -> httpx2.Response:
    raise httpx2.ReadTimeout("no answer", request=request)


def be_unreachable(request: httpx2.Request) -> httpx2.Response:
    raise httpx2.ConnectError("no connection", request=request)


@pytest.mark.parametrize("respond", [refuse, lambda _: httpx2.Response(503), hang, be_unreachable])
def test_no_session_if_workos_refuses_the_code_or_is_down(
    workos: FakeWorkOS, respond: Callable[[httpx2.Request], httpx2.Response]
) -> None:
    workos.respond = respond
    site = Site(workos)
    location, cookies = site.get(CALLBACK, STARTED)

    assert location == "/?sign-in=failed"
    assert "session" not in cookies
    assert site.recorded() == {"app.sign_in.outcome": "failed"}
    assert len(workos.requests) == 1


@pytest.mark.parametrize(
    ("address", "headers", "outcome"),
    [
        (CALLBACK, {}, "not_started_here"),
        (CALLBACK, {"Cookie": "sign-in=other.the-verifier"}, "not_started_here"),
        ("/api/sign-in/callback", STARTED, "not_started_here"),
        ("/api/sign-in/callback?state=the-state&error=access_denied", STARTED, "cancelled"),
        ("/api/sign-in/callback?state=the-state&error=server_error", STARTED, "failed"),
    ],
)
def test_no_session_without_a_code_for_this_browser(
    workos: FakeWorkOS, address: str, headers: dict[str, str], outcome: str
) -> None:
    site = Site(workos)
    location, cookies = site.get(address, headers)

    assert location == "/?sign-in=failed"
    assert "session" not in cookies
    assert site.recorded() == {"app.sign_in.outcome": outcome}
    assert workos.requests == []


def test_no_session_if_sign_in_is_off() -> None:
    site = Site(None)
    location, cookies = site.get(CALLBACK, STARTED)

    assert location == "/?sign-in=failed"
    assert not cookies
    assert site.recorded() == {"app.sign_in.outcome": "failed"}


@pytest.mark.parametrize("respond", [None, refuse, hang])
def test_no_trace_has_the_code_or_anything_personal(
    workos: FakeWorkOS, respond: Callable[[httpx2.Request], httpx2.Response] | None
) -> None:
    workos.respond = respond or workos.respond
    site = Site(workos)
    site.get(CALLBACK, STARTED)

    spans = site.exporter.get_finished_spans()
    everything = "\n".join(span.to_json() for span in spans)
    for secret in (
        "the-code",
        "the-state",
        "the-verifier",
        "you@example.com",
        "refresh_1",
        "sk_test",
    ):
        assert secret not in everything

    # The call to WorkOS is traced too, as a part of the request.
    [server] = [span for span in spans if span.kind is SpanKind.SERVER]
    [call] = [span for span in spans if span.kind is SpanKind.CLIENT]
    assert call.parent == server.context
