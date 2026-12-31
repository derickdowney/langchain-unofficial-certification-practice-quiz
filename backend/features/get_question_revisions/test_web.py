from datetime import UTC, datetime
from typing import Any

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import update
from sqlalchemy.orm import Session

from shared.models import BankPublication, Question, QuestionRevision, Topic

FOREVER = "public, max-age=31536000, immutable"


def ask(api: TestClient, *ids: int) -> list[dict[str, Any]]:
    response = api.get("/api/question-revisions", params={"id": list(ids)})
    assert response.status_code == 200
    return response.json()["questions"]


def test_a_question_looks_the_same_as_in_the_bank(
    api: TestClient, bank: dict[str, int], db_session: Session
) -> None:
    revision = db_session.get_one(QuestionRevision, bank["sky-color"])
    revision.explanation, revision.sources = "Look up.", ["a book"]
    db_session.get_one(Question, "sky-color").tags = ["easy"]
    db_session.add(BankPublication(version="abc", question_count=3))
    db_session.flush()

    published = api.get("/api/question-bank").json()["questions"]
    assert len(published) == 3
    by_revision = sorted(published, key=lambda question: question["revision_id"])
    assert ask(api, *bank.values()) == by_revision


def test_an_old_revision_of_a_question_that_has_changed(
    api: TestClient, bank: dict[str, int], db_session: Session
) -> None:
    old = db_session.get_one(QuestionRevision, bank["sky-color"])
    topic = Topic(path=["Course", "Colors"], position=1)
    db_session.add(topic)
    db_session.flush()
    new = QuestionRevision(
        question_id="sky-color",
        number=2,
        content_hash="new",
        topic_id=topic.id,
        type="true_false",
        section="build",
        prompt="The sky is blue.",
        choices=[{"id": 0, "text": "True", "correct": True}],
        sources=[],
    )
    db_session.add(new)
    db_session.flush()

    before, after = ask(api, new.id, old.id)
    assert (before["revision_id"], before["prompt"], before["topic"], len(before["choices"])) == (
        old.id,
        "sky-color?",
        ["Course", "Sums"],
        4,
    )
    assert (after["revision_id"], after["prompt"], after["topic"], len(after["choices"])) == (
        new.id,
        "The sky is blue.",
        ["Course", "Colors"],
        1,
    )


def test_a_retired_question(api: TestClient, bank: dict[str, int], db_session: Session) -> None:
    retired = datetime(2026, 1, 1, tzinfo=UTC)
    db_session.execute(update(Question).values(retired_at=retired))
    db_session.execute(update(Topic).values(retired_at=retired))
    [question] = ask(api, bank["sky-color"])
    assert question["id"] == "sky-color"


def test_browsers_may_keep_a_complete_answer(api: TestClient, bank: dict[str, int]) -> None:
    known, unknown = bank["sky-color"], max(bank.values()) + 1
    twice = api.get("/api/question-revisions", params={"id": [known, known]})
    assert len(twice.json()["questions"]) == 1
    assert twice.headers["cache-control"] == FOREVER

    # An unknown one is left out. It may exist later, so nobody may keep this answer.
    partly = api.get("/api/question-revisions", params={"id": [known, unknown]})
    assert [question["revision_id"] for question in partly.json()["questions"]] == [known]
    assert "cache-control" not in partly.headers


def test_needs_no_session(api: TestClient, bank: dict[str, int]) -> None:
    response = api.get(
        "/api/question-revisions", params={"id": bank["sky-color"]}, headers={"Cookie": ""}
    )
    assert response.status_code == 200


@pytest.mark.parametrize(
    "ids", [[], ["one"], [-1], [2**31], range(101)], ids=["none", "text", "-1", "33 bits", "101"]
)
def test_refuses_a_wrong_list(api: TestClient, ids: list[Any]) -> None:
    response = api.get("/api/question-revisions", params={"id": list(ids)})
    assert response.status_code == 422


def test_takes_a_hundred_at_once(api: TestClient, bank: dict[str, int]) -> None:
    first = bank["sky-color"]
    assert len(ask(api, *range(first, first + 100))) == 3


def test_the_server_keeps_what_it_has_loaded(
    api: TestClient, bank: dict[str, int], db_session: Session
) -> None:
    before = ask(api, *bank.values())
    db_session.execute(update(QuestionRevision).values(prompt="It never changes in real life."))
    assert ask(api, *bank.values()) == before
