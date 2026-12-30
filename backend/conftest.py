"""Shared pytest fixtures: the test database, rebuilt from the migrations once per run, and WorkOS.

The second one is a fake, so no test needs the network.
"""

import json
from collections.abc import Callable, Iterator
from pathlib import Path

import httpx2
import jwt
import pytest
from alembic import command
from alembic.config import Config
from opentelemetry.sdk.trace import TracerProvider
from sqlalchemy import Engine, text
from sqlalchemy.orm import Session

from bootstrap.settings import Settings
from bootstrap.sign_in import make_sign_in
from shared.db import make_engine
from shared.session import SignInDeps

ALEMBIC_INI = Path(__file__).resolve().parent / "alembic.ini"


def require_test_database_url() -> str:
    url = Settings().test_database_url
    if url is None:
        pytest.fail("TEST_DATABASE_URL is not set: database tests must always run.")
    return url


def alembic_config(url: str) -> Config:
    cfg = Config(str(ALEMBIC_INI))
    # Alembic's config treats % as special, so double it.
    cfg.set_main_option("sqlalchemy.url", url.replace("%", "%%"))
    return cfg


@pytest.fixture(scope="session")
def alembic_cfg() -> Config:
    return alembic_config(require_test_database_url())


@pytest.fixture(scope="session")
def db_engine(alembic_cfg: Config) -> Iterator[Engine]:
    """The test database, wiped and migrated to head once per run."""
    engine = make_engine(require_test_database_url())
    with engine.begin() as conn:
        conn.execute(text("DROP SCHEMA public CASCADE"))
        conn.execute(text("CREATE SCHEMA public"))
    command.upgrade(alembic_cfg, "head")
    yield engine
    engine.dispose()


@pytest.fixture
def db_session(db_engine: Engine) -> Iterator[Session]:
    """A session whose changes, commits included, are rolled back after the test."""
    with db_engine.connect() as conn:
        transaction = conn.begin()
        session = Session(bind=conn, join_transaction_mode="create_savepoint")
        try:
            yield session
        finally:
            session.close()
            transaction.rollback()


class FakeWorkOS:
    """Answers the real SDK instead of WorkOS. The network is all that a test leaves out."""

    settings = Settings(
        _env_file=None,
        database_url="unused",
        workos_api_key="sk_test_default",
        workos_client_id="client_test",
        # 32 zeros, which is a key that nobody would use.
        workos_cookie_password="A" * 43 + "=",
        workos_redirect_uri="https://testserver/api/sign-in/callback",
    )

    def __init__(self) -> None:
        self.requests: list[httpx2.Request] = []
        self.respond: Callable[[httpx2.Request], httpx2.Response] = self.give_session
        self._answers = 1

    def __call__(self, request: httpx2.Request) -> httpx2.Response:
        self.requests.append(request)
        return self.respond(request)

    def give_session(self, request: httpx2.Request) -> httpx2.Response:
        """Sign someone in, or renew their session.

        As strict as the emulator: a renewed session has a new refresh token (`refresh_2`, then
        `refresh_3`), and the old one doesn't count any more.
        """
        asked = json.loads(request.content)
        if asked["grant_type"] == "refresh_token":
            if asked["refresh_token"] != f"refresh_{self._answers}":
                return httpx2.Response(400, json={"error": "invalid_grant"})
            self._answers += 1

        claims = {"sub": "user_1", "sid": "session_1"}
        user = {
            "object": "user",
            "id": "user_1",
            "email": "you@example.com",
            "email_verified": True,
            "first_name": None,
            "last_name": None,
            "profile_picture_url": None,
            "external_id": None,
            "last_sign_in_at": None,
            "created_at": "2026-12-30T00:00:00.000Z",
            "updated_at": "2026-12-30T00:00:00.000Z",
        }
        return httpx2.Response(
            200,
            json={
                "user": user,
                "access_token": jwt.encode(claims, "a key that nobody checks, 32 bytes"),
                "refresh_token": f"refresh_{self._answers}",
            },
        )

    def make_deps(self, provider: TracerProvider | None = None) -> SignInDeps:
        deps = make_sign_in(self.settings, provider or TracerProvider())
        assert deps is not None
        return deps


@pytest.fixture
def workos(monkeypatch: pytest.MonkeyPatch) -> FakeWorkOS:
    fake = FakeWorkOS()
    # Below everything that the app sets up: its client, the limits and the tracing.
    monkeypatch.setattr(httpx2.HTTPTransport, "handle_request", lambda self, request: fake(request))
    return fake
