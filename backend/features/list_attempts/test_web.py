import json
from typing import Any
from uuid import UUID

import pytest
from fastapi.testclient import TestClient
from opentelemetry.sdk.trace import TracerProvider
from opentelemetry.sdk.trace.export import SimpleSpanProcessor
from opentelemetry.sdk.trace.export.in_memory_span_exporter import InMemorySpanExporter
from opentelemetry.trace import SpanKind
from sqlalchemy.orm import Session, sessionmaker

from conftest import FakeWorkOS, make_quiz, open_api
from shared.models import QuestionRevision

FINISHED_AT = "2026-12-16T21:50:07.000Z"
RIGHT: list[list[int]] = [[1], [0, 2], [0]]


def save(api: TestClient, *quizzes: dict[str, Any]) -> None:
    for quiz in quizzes:
        assert api.post("/api/attempts", json=quiz).status_code == 200


def as_text(value: object) -> str:
    # The browser compares times as text, and 20.0 isn't written like 20. Only the order of the
    # keys doesn't matter: Postgres sorts those of the settings.
    return json.dumps(value, sort_keys=True)


@pytest.mark.parametrize(
    ("answers", "changes", "has_choice_order"),
    [
        (RIGHT, {}, True),
        ([[1]], {"finished_at": None}, True),
        (
            RIGHT,
            {
                "mode": "practice",
                "settings": {"topics": [["Course", "Sums"]], "order": "by_topic", "length": 20},
            },
            False,
        ),
        (RIGHT, {"settings": None}, False),
    ],
    ids=["finished", "unfinished", "from before 5G, 5I and 5K", "an exam from before 5G and 5AK"],
)
def test_a_quiz_comes_back_as_it_was_sent(
    api: TestClient,
    bank: dict[str, int],
    answers: list[list[int]],
    changes: dict[str, Any],
    has_choice_order: bool,
) -> None:
    quiz = make_quiz(bank, *answers, finished_at=FINISHED_AT) | changes
    if not has_choice_order:
        for answer in quiz["answers"]:
            del answer["choice_order"]
    save(api, quiz)
    assert as_text(api.get("/api/attempts").json()) == as_text({"attempts": [quiz]})


def test_the_grading_is_the_servers(api: TestClient, bank: dict[str, int]) -> None:
    save(api, make_quiz(bank, [1], [0]))
    [quiz] = api.get("/api/attempts").json()["attempts"]
    assert [answer["correct"] for answer in quiz["answers"]] == [True, False, None]


def test_the_newest_quiz_comes_first(api: TestClient, bank: dict[str, int]) -> None:
    def quiz(number: int, started: str, finished: str | None = None) -> dict[str, Any]:
        answers = RIGHT if finished else []
        return make_quiz(bank, *answers, finished_at=finished) | {
            "id": str(UUID(int=number)),
            "started_at": started,
        }

    day = "2026-12-16T"
    save(
        api,
        # Finished ones count from their end, and open ones from their start.
        quiz(1, started=f"{day}09:00:00.000Z", finished=f"{day}10:00:00.000Z"),
        quiz(2, started=f"{day}08:00:00.000Z", finished=f"{day}12:00:00.000Z"),
        quiz(3, started=f"{day}11:00:00.000Z"),
        quiz(4, started=f"{day}07:00:00.000Z"),
    )
    quizzes = api.get("/api/attempts").json()["attempts"]
    assert [UUID(quiz["id"]).int for quiz in quizzes] == [2, 3, 1, 4]


def test_only_the_users_own_quizzes(
    api: TestClient,
    session_factory: sessionmaker[Session],
    workos: FakeWorkOS,
    bank: dict[str, int],
) -> None:
    save(api, make_quiz(bank, [1]))
    other = open_api(session_factory, workos, "user_2")
    assert other.get("/api/attempts").json() == {"attempts": []}

    save(other, make_quiz(bank, [3], [1]))
    [quiz] = other.get("/api/attempts").json()["attempts"]
    assert [answer["selected"] for answer in quiz["answers"]] == [[3], [1], None]


def test_a_question_that_has_changed_keeps_its_old_revision(
    api: TestClient, bank: dict[str, int], db_session: Session
) -> None:
    quiz = make_quiz(bank, *RIGHT, finished_at=FINISHED_AT)
    save(api, quiz)
    old = db_session.get_one(QuestionRevision, bank["sky-color"])
    db_session.add(
        QuestionRevision(
            question_id=old.question_id,
            number=2,
            content_hash="new",
            topic_id=old.topic_id,
            type=old.type,
            section=old.section,
            prompt="Another prompt",
            choices=old.choices,
            sources=[],
        )
    )
    db_session.flush()
    assert as_text(api.get("/api/attempts").json()) == as_text({"attempts": [quiz]})


def test_needs_a_session(api: TestClient) -> None:
    assert api.get("/api/attempts", headers={"Cookie": ""}).status_code == 401


def test_the_trace_has_the_number_of_quizzes(
    api: TestClient,
    session_factory: sessionmaker[Session],
    workos: FakeWorkOS,
    bank: dict[str, int],
) -> None:
    save(api, make_quiz(bank), make_quiz(bank, [1]) | {"id": str(UUID(int=1))})
    exporter = InMemorySpanExporter()
    provider = TracerProvider()
    provider.add_span_processor(SimpleSpanProcessor(exporter))
    open_api(session_factory, workos, provider=provider).get("/api/attempts")

    [server] = [span for span in exporter.get_finished_spans() if span.kind is SpanKind.SERVER]
    assert (server.attributes or {})["app.attempts.count"] == 2
