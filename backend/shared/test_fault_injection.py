import logging
import re
import time
from pathlib import Path

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import SimpleSpanProcessor
from opentelemetry.sdk.trace.export.in_memory_span_exporter import InMemorySpanExporter
from opentelemetry.trace import SpanKind
from sqlalchemy import Engine

from hosts.web import create_app
from shared.db import make_session_factory
from shared.deps import AppDeps
from shared.fault_injection import Fault, inject_faults, parse_faults
from shared.telemetry import instrument_app


@pytest.fixture
def deps(db_engine: Engine) -> AppDeps:
    return AppDeps(
        session_factory=make_session_factory(db_engine),
        app_env="test",
        app_version="test",
        content_dir=Path("unused"),
    )


@pytest.mark.parametrize(
    ("setting", "faults"),
    [
        ("", {}),
        (" ", {}),
        ("/api/health=error", {"/api/health": Fault("error")}),
        ("/api/health=slow:5", {"/api/health": Fault("slow", 5)}),
        (
            "/api/question-bank=slow:0.5, /api/health=error",
            {"/api/question-bank": Fault("slow", 0.5), "/api/health": Fault("error")},
        ),
    ],
)
def test_parse_faults(setting: str, faults: dict[str, Fault]) -> None:
    assert parse_faults(setting) == faults


@pytest.mark.parametrize(
    "entry",
    [
        "nonsense",
        "/health=error",
        "/api/=error",
        "/api/health",
        "/api/health=",
        "/api/health=eror",
        "/api/health=error:5",
        "/api/health=slow",
        "/api/health=slow:",
        "/api/health=slow:five",
        "/api/health=slow:-5",
        "",
    ],
)
def test_an_entry_that_cannot_be_read_is_named(entry: str) -> None:
    with pytest.raises(ValueError, match=re.escape(f"'{entry}'")):
        parse_faults(f"/api/question-bank=error,{entry}")


def test_a_path_can_have_only_one_fault() -> None:
    with pytest.raises(ValueError, match="two faults for /api/health"):
        parse_faults("/api/health=error,/api/health=slow:5")


def test_only_the_named_routes_break() -> None:
    app = FastAPI()

    @app.get("/api/broken")
    @app.get("/api/slow")
    @app.get("/api/fine")
    def answer() -> str:
        return "ok"

    inject_faults(app, parse_faults("/api/broken=error,/api/slow=slow:0.1"))
    with TestClient(app, raise_server_exceptions=False) as client:
        assert client.get("/api/broken").status_code == 500

        started = time.monotonic()
        assert client.get("/api/slow").json() == "ok"
        assert time.monotonic() - started >= 0.1

        assert client.get("/api/fine").json() == "ok"


@pytest.mark.parametrize(("fault", "status"), [("error", 500), ("slow:0.01", 200)])
def test_the_trace_has_what_the_alert_looks_for(deps: AppDeps, fault: str, status: int) -> None:
    exporter = InMemorySpanExporter()
    provider = TracerProvider()
    provider.add_span_processor(SimpleSpanProcessor(exporter))
    app = create_app(deps, faults=parse_faults(f"/api/health={fault}"))
    instrument_app(app, provider)

    with TestClient(app, raise_server_exceptions=False) as client:
        assert client.get("/api/health").status_code == status

    [server] = [s for s in exporter.get_finished_spans() if s.kind is SpanKind.SERVER]
    attributes = server.attributes or {}
    assert attributes["http.route"] == "/api/health"
    assert attributes["http.status_code"] == status
    assert attributes["app.fault.injected"] == fault.partition(":")[0]


def test_a_path_without_a_route_stops_the_app(deps: AppDeps, tmp_path: Path) -> None:
    # With the frontend, as in production, where a browser gets its page for any unknown path.
    (tmp_path / "index.html").write_text("<!doctype html>")
    with pytest.raises(ValueError, match="/api/question-bnak"):
        create_app(deps, frontend_dir=tmp_path, faults=parse_faults("/api/question-bnak=error"))


def test_faults_are_logged_once(deps: AppDeps, caplog: pytest.LogCaptureFixture) -> None:
    with caplog.at_level(logging.WARNING):
        create_app(deps, faults=parse_faults("/api/health=error"))
    [record] = caplog.records
    assert record.levelno == logging.WARNING
    assert "/api/health" in record.getMessage()


def test_nothing_is_added_without_faults(deps: AppDeps, caplog: pytest.LogCaptureFixture) -> None:
    app = create_app(deps, faults=parse_faults(""))
    assert app.user_middleware == []
    assert caplog.records == []
