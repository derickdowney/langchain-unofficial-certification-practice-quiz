from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime
from typing import Any
from uuid import UUID

import pytest
from fastapi.testclient import TestClient
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import SimpleSpanProcessor
from opentelemetry.sdk.trace.export.in_memory_span_exporter import InMemorySpanExporter
from opentelemetry.trace import SpanKind
from sqlalchemy import Engine, select
from sqlalchemy.orm import Session, sessionmaker

from conftest import (
    QUIZ_ID,
    FakeWorkOS,
    make_quiz,
    open_api,
    saved_quizzes,
    wait_for_a_blocked_query,
)
from features.submit_answers.db import lock_quiz
from shared.attempts import save_answers
from shared.db import make_session_factory
from shared.models import AttemptAnswer

ADDRESS = f"/api/attempts/{QUIZ_ID}/answers"
FINISHED_AT = "2026-12-16T21:50:07.000Z"


@pytest.fixture
def started(api: TestClient, bank: dict[str, int]) -> TestClient:
    """The API, for a user who has just started a quiz of three questions."""
    assert api.post("/api/attempts", json=make_quiz(bank)).status_code == 200
    return api


def submit(api: TestClient, *answers: list[int], finished_at: str | None = None) -> dict[str, Any]:
    response = api.post(ADDRESS, json={"answers": answers, "finished_at": finished_at})
    assert response.status_code == 200, response.text
    return response.json()


def test_saves_each_answer_when_it_is_given(started: TestClient, db_session: Session) -> None:
    graded = select(AttemptAnswer.selected, AttemptAnswer.correct).order_by(AttemptAnswer.position)
    assert submit(started, [1]) == {"answers": [[1]], "finished_at": None}
    assert submit(started, [1], [0]) == {"answers": [[1], [0]], "finished_at": None}
    assert db_session.execute(graded).all() == [([1], True), ([0], False), (None, None)]

    assert submit(started, [1], [0], [0], finished_at=FINISHED_AT) == {
        "answers": [[1], [0], [0]],
        "finished_at": FINISHED_AT,
    }
    assert db_session.execute(graded).all() == [([1], True), ([0], False), ([0], True)]


def test_sending_answers_again_changes_nothing(started: TestClient, db_session: Session) -> None:
    for answers in ([], [[1]], [[1], [0]], [[1], [0], [0]]):
        first = submit(started, *answers)
        saved = saved_quizzes(db_session)
        assert submit(started, *answers) == first
        assert saved_quizzes(db_session) == saved


def test_the_first_answer_to_a_question_counts(started: TestClient) -> None:
    submit(started, [1])
    # Another device gives other answers. Only the one to the second question is new.
    assert submit(started, [2], [0]) == {"answers": [[1], [0]], "finished_at": None}
    # The first device doesn't know about it yet.
    assert submit(started, [1], [0, 2]) == {"answers": [[1], [0]], "finished_at": None}


def test_a_request_that_comes_late_takes_nothing_away(started: TestClient) -> None:
    submit(started, [1], [0])
    assert submit(started, [1]) == {"answers": [[1], [0]], "finished_at": None}


def test_an_answer_that_got_lost_comes_with_the_next_one(started: TestClient) -> None:
    assert submit(started, [1], [0, 2]) == {"answers": [[1], [0, 2]], "finished_at": None}


def test_without_a_time_the_quiz_ends_now(started: TestClient) -> None:
    before = datetime.now(UTC)
    finished_at = submit(started, [1], [0], [0])["finished_at"]
    ended = datetime.fromisoformat(finished_at)
    # The answer has no microseconds.
    assert before.replace(microsecond=before.microsecond // 1000 * 1000) <= ended
    assert ended <= datetime.now(UTC)


def test_only_the_last_answer_ends_the_quiz(started: TestClient) -> None:
    # A time counts only once every question has an answer.
    assert submit(started, [1], finished_at="2026-12-16T21:44:00.000Z")["finished_at"] is None
    assert submit(started, [1], [0], [0], finished_at=FINISHED_AT)["finished_at"] == FINISHED_AT
    # From then on, it stays.
    late = submit(started, [1], [0], [1], finished_at="2026-12-17T08:00:00.000Z")
    assert late == {"answers": [[1], [0], [0]], "finished_at": FINISHED_AT}


def test_a_quiz_that_the_account_does_not_have(
    started: TestClient,
    session_factory: sessionmaker[Session],
    workos: FakeWorkOS,
    db_session: Session,
) -> None:
    saved = saved_quizzes(db_session)
    body = {"answers": [[1]], "finished_at": None}
    unknown = f"/api/attempts/{UUID(int=1)}/answers"
    assert started.post(unknown, json=body).status_code == 404
    # Another user can't add anything either, although they know the ID.
    other = open_api(session_factory, workos, "user_2")
    assert other.post(ADDRESS, json=body).status_code == 404
    assert saved_quizzes(db_session) == saved


WRONG: dict[str, dict[str, Any]] = {
    "more answers than questions": {"answers": [[1]] * 4},
    "more answers than any quiz has": {"answers": [[1]] * 2001},
    "too many choices": {"answers": [[1] * 21]},
    "a choice beyond 32 bits": {"answers": [[2**31]]},
    "a gap": {"answers": [None, [1]]},
    "a time without a zone": {"finished_at": "2026-12-16T21:50:07.000"},
    "the end of time": {"finished_at": "9999-12-31T23:59:59-12:00"},
}


@pytest.mark.parametrize("change", WRONG.values(), ids=WRONG.keys())
def test_refuses_wrong_answers(
    started: TestClient, db_session: Session, change: dict[str, Any]
) -> None:
    saved = saved_quizzes(db_session)
    body = {"answers": [[1]], "finished_at": None} | change
    assert started.post(ADDRESS, json=body).status_code == 422
    assert saved_quizzes(db_session) == saved


def test_refuses_an_id_that_no_quiz_can_have(started: TestClient) -> None:
    body = {"answers": [[1]], "finished_at": None}
    assert started.post("/api/attempts/1/answers", json=body).status_code == 422


def test_needs_a_session(started: TestClient, db_session: Session) -> None:
    saved = saved_quizzes(db_session)
    body = {"answers": [[1]], "finished_at": None}
    assert started.post(ADDRESS, json=body, headers={"Cookie": ""}).status_code == 401
    assert saved_quizzes(db_session) == saved


def test_a_new_cookie_arrives_with_a_refusal_too(
    session_factory: sessionmaker[Session], workos: FakeWorkOS
) -> None:
    api = open_api(session_factory, workos, just_checked=False)
    response = api.post(ADDRESS, json={"answers": [[1]], "finished_at": None})
    assert response.status_code == 404
    assert response.headers["set-cookie"].startswith("session=")
    assert response.headers["cache-control"] == "no-store"


def test_the_trace_says_which_quiz_it_was(
    started: TestClient, session_factory: sessionmaker[Session], workos: FakeWorkOS
) -> None:
    submit(started, [1], [0])
    exporter = InMemorySpanExporter()
    provider = TracerProvider()
    provider.add_span_processor(SimpleSpanProcessor(exporter))
    # The count is what the account has, not what was sent.
    submit(open_api(session_factory, workos, provider=provider), [1])

    [server] = [span for span in exporter.get_finished_spans() if span.kind is SpanKind.SERVER]
    attributes = server.attributes or {}
    assert {name: attributes[name] for name in attributes if name.startswith("app.")} == {
        "app.user.id": "user_1",
        "app.quiz.id": QUIZ_ID,
        "app.quiz.mode": "exam",
        "app.quiz.question_count": 3,
        "app.quiz.answer_count": 2,
    }


def test_two_answers_at_the_same_moment(
    db_engine: Engine, workos: FakeWorkOS, committed_bank: dict[str, int]
) -> None:
    api = open_api(make_session_factory(db_engine), workos)
    api.post("/api/attempts", json=make_quiz(committed_bank))
    with ThreadPoolExecutor() as pool, Session(db_engine) as first:
        quiz = lock_quiz(first, "user_1", UUID(QUIZ_ID))
        assert quiz is not None
        save_answers(first, quiz, [[1]], None)

        second = pool.submit(submit, api, [0], [0])
        wait_for_a_blocked_query(db_engine)
        first.commit()
        # Only one of the two answers to the first question is saved, and both devices get it.
        assert second.result(timeout=5) == {"answers": [[1], [0]], "finished_at": None}
