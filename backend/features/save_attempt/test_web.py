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
from features.save_attempt.db import add_questions, lock_or_add
from features.save_attempt.handler import SentQuiz
from shared.attempts import save_answers
from shared.db import make_session_factory
from shared.models import Attempt, AttemptAnswer

FINISHED_AT = "2026-12-16T21:50:07.000Z"


def save(api: TestClient, quiz: dict[str, Any]) -> dict[str, Any]:
    response = api.post("/api/attempts", json=quiz)
    assert response.status_code == 200, response.text
    return response.json()


def test_saves_a_quiz_from_its_start(
    api: TestClient, bank: dict[str, int], db_session: Session
) -> None:
    assert save(api, make_quiz(bank)) == {"answers": [], "finished_at": None}

    attempt = db_session.scalars(select(Attempt)).one()
    assert (attempt.user_id, attempt.quiz_id, attempt.mode, attempt.bank_version) == (
        "user_1",
        UUID(QUIZ_ID),
        "exam",
        "3f9a1c",
    )
    assert attempt.settings == make_quiz(bank)["settings"]
    assert attempt.started_at == datetime(2026, 12, 16, 21, 43, 42, tzinfo=UTC)
    assert attempt.finished_at is None

    questions = db_session.scalars(select(AttemptAnswer).order_by(AttemptAnswer.position)).all()
    assert [(q.position, q.revision_id, q.choice_order) for q in questions] == [
        (0, bank["sky-color"], [3, 2, 1, 0]),
        (1, bank["even-numbers"], [3, 2, 1, 0]),
        (2, bank["one-plus-one"], [1, 0]),
    ]
    assert [(q.selected, q.correct) for q in questions] == [(None, None)] * 3


def test_grades_the_answers_itself(
    api: TestClient, bank: dict[str, int], db_session: Session
) -> None:
    # The browser says that all of them are right.
    assert save(api, make_quiz(bank, [1], [0])) == {"answers": [[1], [0]], "finished_at": None}
    correct = select(AttemptAnswer.correct).order_by(AttemptAnswer.position)
    assert db_session.scalars(correct).all() == [True, False, None]


def test_saves_a_finished_quiz(api: TestClient, bank: dict[str, int], db_session: Session) -> None:
    quiz = make_quiz(bank, [1], [0, 2], [], finished_at=FINISHED_AT)
    assert save(api, quiz) == {"answers": [[1], [0, 2], []], "finished_at": FINISHED_AT}
    assert db_session.scalars(select(Attempt.finished_at)).all() == [
        datetime(2026, 12, 16, 21, 50, 7, tzinfo=UTC)
    ]


@pytest.mark.parametrize(
    ("answers", "finished_at"),
    [([], None), ([[1], [0]], None), ([[1], [0], [0]], FINISHED_AT)],
    ids=["just started", "with some answers", "finished"],
)
def test_sending_a_quiz_again_changes_nothing(
    api: TestClient,
    bank: dict[str, int],
    db_session: Session,
    answers: list[list[int]],
    finished_at: str | None,
) -> None:
    quiz = make_quiz(bank, *answers, finished_at=finished_at)
    first = save(api, quiz)
    saved = saved_quizzes(db_session)
    assert save(api, quiz) == first
    assert saved_quizzes(db_session) == saved


def test_only_the_answers_that_are_new_are_added(api: TestClient, bank: dict[str, int]) -> None:
    save(api, make_quiz(bank, [1]))
    # The first question has another answer now, for example from a device that was offline.
    again = make_quiz(bank, [3], [0, 2], [1], finished_at=FINISHED_AT)
    assert save(api, again) == {"answers": [[1], [0, 2], [1]], "finished_at": FINISHED_AT}
    # And here the last answers are missing.
    assert save(api, make_quiz(bank, [2])) == save(api, again)


@pytest.mark.parametrize(
    "settings",
    [
        None,
        {"topics": [["Course", "Sums"]], "order": "by_topic", "length": 10},
        {"topics": [], "tags": ["mcp"], "order": "shuffled", "length": None},
        {"topics": [], "tags": [], "only": "missed", "order": "shuffled", "length": 1},
    ],
    ids=["an exam before task 5AK", "before 5K", "before 5I", "now"],
)
def test_what_an_old_quiz_lacks_stays_missing(
    api: TestClient, bank: dict[str, int], db_session: Session, settings: dict[str, Any] | None
) -> None:
    quiz = make_quiz(bank, [1], [0, 2], [0], finished_at=FINISHED_AT) | {"settings": settings}
    for answer in quiz["answers"]:
        del answer["choice_order"]  # as before task 5G
    save(api, quiz)

    assert db_session.scalars(select(Attempt.settings)).all() == [settings]
    assert db_session.scalars(select(AttemptAnswer.choice_order)).all() == [None, None, None]


def test_the_visitors_limit_can_be_any_number(
    api: TestClient, bank: dict[str, int], db_session: Session
) -> None:
    for length, saved in ((20, 20), (3_000_000_000, 3_000_000_000), (1e23, 10**23)):
        quiz = make_quiz(bank)
        quiz["settings"]["length"] = length
        quiz["id"] = str(UUID(int=saved))
        save(api, quiz)
        last = db_session.scalars(select(Attempt).order_by(Attempt.id.desc()).limit(1)).one()
        assert last.settings and last.settings["length"] == saved


def test_two_users_can_have_the_same_quiz(
    api: TestClient,
    session_factory: sessionmaker[Session],
    workos: FakeWorkOS,
    bank: dict[str, int],
    db_session: Session,
) -> None:
    save(api, make_quiz(bank, [1]))
    saved = saved_quizzes(db_session)

    other = open_api(session_factory, workos, "user_2")
    quiz = make_quiz(bank, [0], [0], [1], finished_at=FINISHED_AT)
    assert save(other, quiz) == {"answers": [[0], [0], [1]], "finished_at": FINISHED_AT}
    now = saved_quizzes(db_session)
    assert all(row in now for row in saved)


@pytest.mark.parametrize("change", ["another order", "one less", "one twice"])
def test_refuses_the_same_quiz_with_other_questions(
    api: TestClient, bank: dict[str, int], db_session: Session, change: str
) -> None:
    save(api, make_quiz(bank, [1]))
    saved = saved_quizzes(db_session)

    quiz = make_quiz(bank)
    first, *others = quiz["answers"]
    quiz["answers"] = {
        "another order": [*others, first],
        "one less": [first, others[0]],
        "one twice": [first, *others, first],
    }[change]
    assert api.post("/api/attempts", json=quiz).status_code == 409
    assert saved_quizzes(db_session) == saved


TOO_BIG = 2**31

WRONG_QUIZZES: dict[str, dict[str, Any]] = {
    "not a UUID": {"id": "1"},
    "an unknown mode": {"mode": "game"},
    "no settings at all": {"settings": {}},
    "a limit of 0": {"settings": {"topics": [], "order": "shuffled", "length": 0}},
    "a tag that is null": {
        "settings": {"topics": [], "tags": None, "order": "shuffled", "length": None}
    },
    "too many topics": {
        "settings": {"topics": [["Course"]] * 501, "order": "shuffled", "length": None}
    },
    "a character that Postgres can't store": {"bank_version": "3f9a\0"},
    "a very long version": {"bank_version": "3" * 201},
    "a time without a zone": {"started_at": "2026-12-16T21:43:42.000"},
    "a time that Python can't read back": {"started_at": "0001-01-01T00:00:00+14:00"},
    "the end of time": {"finished_at": "9999-12-31T23:59:59-12:00"},
    "no questions": {"answers": []},
}


@pytest.mark.parametrize("change", WRONG_QUIZZES.values(), ids=WRONG_QUIZZES.keys())
def test_refuses_a_wrong_quiz(
    api: TestClient, bank: dict[str, int], db_session: Session, change: dict[str, Any]
) -> None:
    assert api.post("/api/attempts", json=make_quiz(bank) | change).status_code == 422
    assert saved_quizzes(db_session) == []


WRONG_ANSWERS: dict[str, dict[str, Any]] = {
    "an unknown revision": {"revision_id": TOO_BIG - 1},
    "another question's revision": {"question_id": "even-numbers"},
    "a revision beyond 32 bits": {"revision_id": TOO_BIG},
    "a choice beyond 32 bits": {"selected": [TOO_BIG]},
    "a place beyond 32 bits": {"choice_order": [TOO_BIG]},
    "too many choices": {"choice_order": list(range(21))},
    "too many answers": {"selected": [1] * 21},
    "no word on the answer": {"selected": ...},
}


@pytest.mark.parametrize("change", WRONG_ANSWERS.values(), ids=WRONG_ANSWERS.keys())
def test_refuses_a_wrong_answer(
    api: TestClient, bank: dict[str, int], db_session: Session, change: dict[str, Any]
) -> None:
    quiz = make_quiz(bank, [1])
    changed = quiz["answers"][0] | change
    quiz["answers"][0] = {name: value for name, value in changed.items() if value is not ...}
    assert api.post("/api/attempts", json=quiz).status_code == 422
    assert saved_quizzes(db_session) == []


def test_refuses_an_open_question_before_an_answer(
    api: TestClient, bank: dict[str, int], db_session: Session
) -> None:
    quiz = make_quiz(bank, [1], [0, 2])
    quiz["answers"][0]["selected"] = None
    assert api.post("/api/attempts", json=quiz).status_code == 422
    assert saved_quizzes(db_session) == []


def test_refuses_more_questions_than_any_quiz_has(
    api: TestClient, bank: dict[str, int], db_session: Session
) -> None:
    quiz = make_quiz(bank)
    question = quiz["answers"][0]
    assert api.post("/api/attempts", json=quiz | {"answers": [question] * 2001}).status_code == 422
    assert saved_quizzes(db_session) == []
    save(api, quiz | {"answers": [question] * 2000})


def another(quiz: dict[str, Any], number: int) -> dict[str, Any]:
    """The same quiz with an ID of its own."""
    return quiz | {"id": str(UUID(int=number))}


def test_a_full_account_takes_no_new_quiz(
    api: TestClient, bank: dict[str, int], db_session: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr("features.save_attempt.handler.MAX_ACCOUNT_QUESTIONS", 6)
    finished = another(make_quiz(bank, [1], [0, 2], [0], finished_at=FINISHED_AT), 1)
    unfinished = another(make_quiz(bank, [1]), 2)
    save(api, finished)
    save(api, unfinished)  # This is just enough, with three questions each.
    saved = saved_quizzes(db_session)

    new = make_quiz(bank)
    new["answers"] = new["answers"][:1]
    assert api.post("/api/attempts", json=new).status_code == 413
    # Whether it's right comes first: there is no use in keeping a wrong one until there's room.
    new["answers"][0]["question_id"] = "unknown"
    assert api.post("/api/attempts", json=new).status_code == 422
    assert saved_quizzes(db_session) == saved

    # What the account has can go on, however it's sent.
    save(api, finished)
    save(api, another(make_quiz(bank, [1], [0]), 2))
    path = f"/api/attempts/{UUID(int=2)}/answers"
    last = api.post(path, json={"answers": [[1], [0], [0]], "finished_at": FINISHED_AT})
    assert last.json() == {"answers": [[1], [0], [0]], "finished_at": FINISHED_AT}


def test_clearing_the_history_makes_room(
    api: TestClient, bank: dict[str, int], monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr("features.save_attempt.handler.MAX_ACCOUNT_QUESTIONS", 5)
    save(api, another(make_quiz(bank, [1], [0], [0], finished_at=FINISHED_AT), 1))
    assert api.post("/api/attempts", json=make_quiz(bank)).status_code == 413
    api.delete("/api/attempts")
    save(api, make_quiz(bank))


def test_other_accounts_dont_count(
    api: TestClient,
    session_factory: sessionmaker[Session],
    workos: FakeWorkOS,
    bank: dict[str, int],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    # Both limits are just enough for one quiz.
    monkeypatch.setattr("features.save_attempt.handler.MAX_ACCOUNT_QUESTIONS", 3)
    monkeypatch.setattr("features.save_attempt.handler.MAX_ACCOUNT_SETTINGS", 150)
    save(api, make_quiz(bank))
    save(open_api(session_factory, workos, "user_2"), make_quiz(bank))


def test_an_account_can_be_full_of_settings(
    api: TestClient, bank: dict[str, int], db_session: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr("features.save_attempt.handler.MAX_ACCOUNT_SETTINGS", 2_500)
    save(api, make_quiz(bank) | {"settings": None})
    big = make_quiz(bank)
    big["settings"]["tags"] = [
        f"{number:0100}" for number in range(10)
    ]  # a little over 1,000 bytes
    save(api, another(big, 1))
    save(api, another(big, 2))
    saved = saved_quizzes(db_session)
    assert api.post("/api/attempts", json=another(big, 3)).status_code == 413
    assert saved_quizzes(db_session) == saved


def test_needs_a_session(
    api: TestClient, bank: dict[str, int], db_session: Session, workos: FakeWorkOS
) -> None:
    response = api.post("/api/attempts", json=make_quiz(bank), headers={"Cookie": ""})
    assert response.status_code == 401
    assert saved_quizzes(db_session) == []


def test_a_new_cookie_arrives_with_a_refusal_too(
    session_factory: sessionmaker[Session], workos: FakeWorkOS, bank: dict[str, int]
) -> None:
    quiz = make_quiz(bank)
    quiz["answers"][0]["question_id"] = "unknown"
    api = open_api(session_factory, workos, just_checked=False)
    response = api.post("/api/attempts", json=quiz)
    assert response.status_code == 422
    assert response.headers["set-cookie"].startswith("session=")
    assert response.headers["cache-control"] == "no-store"


def test_the_trace_says_which_quiz_it_was(
    session_factory: sessionmaker[Session], workos: FakeWorkOS, bank: dict[str, int]
) -> None:
    exporter = InMemorySpanExporter()
    provider = TracerProvider()
    provider.add_span_processor(SimpleSpanProcessor(exporter))
    save(open_api(session_factory, workos, provider=provider), make_quiz(bank, [1], [0]))

    [server] = [span for span in exporter.get_finished_spans() if span.kind is SpanKind.SERVER]
    attributes = server.attributes or {}
    assert {name: attributes[name] for name in attributes if name.startswith("app.")} == {
        "app.user.id": "user_1",
        "app.quiz.id": QUIZ_ID,
        "app.quiz.mode": "exam",
        "app.quiz.question_count": 3,
        "app.quiz.answer_count": 2,
    }


def test_the_same_new_quiz_twice_at_the_same_moment(
    db_engine: Engine, workos: FakeWorkOS, committed_bank: dict[str, int]
) -> None:
    api = open_api(make_session_factory(db_engine), workos)
    with ThreadPoolExecutor() as pool, Session(db_engine) as first:
        sent = SentQuiz.model_validate(make_quiz(committed_bank, [1]))
        quiz = add_questions(first, lock_or_add(first, "user_1", sent), sent.answers)
        save_answers(first, quiz, sent.answers_so_far(), None)

        second = pool.submit(save, api, make_quiz(committed_bank, [0], [0]))
        wait_for_a_blocked_query(db_engine)
        first.commit()
        assert second.result(timeout=5) == {"answers": [[1], [0]], "finished_at": None}
