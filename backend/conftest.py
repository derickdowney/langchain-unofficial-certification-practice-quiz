"""Shared pytest fixtures: the test database, rebuilt from the migrations once per run, WorkOS, and
what a test of a quiz in an account needs.

WorkOS is a fake, so no test needs the network.
"""

import json
import time
from collections.abc import Callable, Iterator
from pathlib import Path
from typing import Any

import httpx2
import jwt
import pytest
from alembic import command
from alembic.config import Config
from fastapi.testclient import TestClient
from opentelemetry.sdk.trace import TracerProvider
from sqlalchemy import Engine, select, text
from sqlalchemy.orm import Session, sessionmaker

from bootstrap.settings import Settings
from bootstrap.sign_in import make_sign_in
from hosts.web import create_app
from shared.db import make_engine
from shared.deps import AppDeps
from shared.models import Attempt, AttemptAnswer, Base, Question, QuestionRevision, Topic
from shared.session import SignInDeps, UserSession
from shared.telemetry import instrument_app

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
        self.respond: Callable[[httpx2.Request], httpx2.Response] = self.answer
        # The users that it doesn't have any more, by their ID. It has any other.
        self.deleted: set[str] = set()
        self._answers = 1

    def __call__(self, request: httpx2.Request) -> httpx2.Response:
        self.requests.append(request)
        return self.respond(request)

    def answer(self, request: httpx2.Request) -> httpx2.Response:
        _, is_user, user_id = request.url.path.partition("/users/")
        if not is_user:
            return self.give_session(request)
        if user_id in self.deleted:
            return httpx2.Response(404, json={"code": "entity_not_found"})
        if request.method == "DELETE":
            self.deleted.add(user_id)
            return httpx2.Response(200)
        return httpx2.Response(200, json=self.user(user_id))

    def user(self, user_id: str) -> dict[str, Any]:
        return {
            "object": "user",
            "id": user_id,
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

    def give_session(self, request: httpx2.Request) -> httpx2.Response:
        """Sign someone in, or renew their session. It's always `user_1`.

        As strict as the emulator: a renewed session has a new refresh token (`refresh_2`, then
        `refresh_3`), and the old one doesn't count any more. Nor does any of a deleted user.
        """
        asked = json.loads(request.content)
        if asked["grant_type"] == "refresh_token":
            if asked["refresh_token"] != f"refresh_{self._answers}" or "user_1" in self.deleted:
                return httpx2.Response(400, json={"error": "invalid_grant"})
            self._answers += 1

        claims = {"sub": "user_1", "sid": "session_1"}
        return httpx2.Response(
            200,
            json={
                "user": self.user("user_1"),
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


# Three questions, each with the ids of its right choices and the number of all of them.
QUESTIONS = {"sky-color": ([1], 4), "even-numbers": ([0, 2], 4), "one-plus-one": ([0], 2)}


def add_bank(session: Session) -> dict[str, int]:
    """Save `QUESTIONS`, and give the id of each one's revision."""
    topic = Topic(path=["Course", "Sums"], position=0)
    session.add_all([topic, *(Question(id=id) for id in QUESTIONS)])
    session.flush()
    revisions = [
        QuestionRevision(
            question_id=id,
            number=1,
            content_hash=id,
            topic_id=topic.id,
            type="multiple_select" if len(right) > 1 else "single_choice",
            section="test",
            prompt=f"{id}?",
            choices=[{"id": n, "text": f"{n}", "correct": n in right} for n in range(count)],
            sources=[],
        )
        for id, (right, count) in QUESTIONS.items()
    ]
    session.add_all(revisions)
    session.flush()
    return {revision.question_id: revision.id for revision in revisions}


@pytest.fixture
def bank(db_session: Session) -> dict[str, int]:
    """The revisions' ids by question. The test's quizzes are about these three questions."""
    return add_bank(db_session)


@pytest.fixture
def committed_bank(db_engine: Engine) -> Iterator[dict[str, int]]:
    """The same, for a test with two connections: neither sees what the other hasn't committed.

    Whatever the test commits is deleted afterwards.
    """
    with Session(db_engine) as session:
        revisions = add_bank(session)
        session.commit()
    yield revisions
    with db_engine.begin() as conn:
        for table in reversed(Base.metadata.sorted_tables):
            conn.execute(table.delete())


QUIZ_ID = "5b0c1f2e-8d4a-4e7b-9a51-2f3c6d7e8a90"


def make_quiz(
    bank: dict[str, int], *selected: list[int], finished_at: str | None = None
) -> dict[str, Any]:
    """An exam of all questions as the browser sends it, with answers to the first of them.

    The browser calls every answer right, whatever it is.
    """
    answers = [
        {
            "question_id": question_id,
            "revision_id": revision_id,
            "choice_order": list(reversed(range(QUESTIONS[question_id][1]))),
            "selected": selected[place] if place < len(selected) else None,
            "correct": True if place < len(selected) else None,
        }
        for place, (question_id, revision_id) in enumerate(bank.items())
    ]
    return {
        "id": QUIZ_ID,
        "mode": "exam",
        "settings": {"topics": [], "tags": [], "only": None, "order": "shuffled", "length": None},
        "bank_version": "3f9a1c",
        "started_at": "2026-12-16T21:43:42.000Z",
        "finished_at": finished_at,
        "answers": answers,
    }


def open_api(
    session_factory: sessionmaker[Session],
    workos: FakeWorkOS,
    user_id: str = "user_1",
    provider: TracerProvider | None = None,
    just_checked: bool = True,
    sign_in: SignInDeps | None = None,
) -> TestClient:
    """The API, with a client that is signed in as this user.

    With `just_checked=False`, the first request asks WorkOS and brings a new cookie. Then the user
    can only be `user_1`.
    """
    sign_in = sign_in or workos.make_deps(provider)
    session = UserSession(
        user_id=user_id, session_id="session_1", email="you@example.com", refresh_token="refresh_1"
    )
    if just_checked:
        sign_in.sessions.remember(session)
    deps = AppDeps(
        session_factory=session_factory,
        app_env="test",
        app_version="test",
        content_dir=Path("unused"),
        sign_in=sign_in,
    )
    app = create_app(deps)
    if provider:
        instrument_app(app, provider)
    return TestClient(app, headers={"Cookie": f"session={session.seal(sign_in.cookie_key)}"})


@pytest.fixture
def session_factory(db_session: Session) -> sessionmaker[Session]:
    """For the app under test. Its commits are rolled back with everything else."""
    return sessionmaker(bind=db_session.connection(), join_transaction_mode="create_savepoint")


@pytest.fixture
def api(session_factory: sessionmaker[Session], workos: FakeWorkOS) -> TestClient:
    """The API, signed in as `user_1`."""
    return open_api(session_factory, workos)


def saved_quizzes(session: Session) -> list[tuple[Any, ...]]:
    """Every row of both tables, to compare before and after."""
    attempts = select(Attempt.__table__).order_by(Attempt.id)
    answers = select(AttemptAnswer.__table__).order_by(
        AttemptAnswer.attempt_id, AttemptAnswer.position
    )
    return [tuple(row) for query in (attempts, answers) for row in session.execute(query)]


def wait_for_a_blocked_query(engine: Engine) -> None:
    """Return once a query has to wait for another connection's transaction."""
    blocked = text(
        "SELECT count(*) FROM pg_stat_activity"
        " WHERE datname = current_database() AND wait_event_type = 'Lock'"
    )
    deadline = time.monotonic() + 5
    # Within one transaction, the answer would never change.
    with engine.connect().execution_options(isolation_level="AUTOCOMMIT") as conn:
        while not conn.scalar(blocked):
            assert time.monotonic() < deadline, "No query had to wait"
            time.sleep(0.01)
