from concurrent.futures import ThreadPoolExecutor
from uuid import UUID

import pytest
from fastapi.testclient import TestClient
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
from shared.attempts import SavedQuiz, load_questions, save_answers
from shared.db import make_session_factory
from shared.models import Attempt

ADDRESS = f"/api/attempts/{QUIZ_ID}"
FINISHED_AT = "2026-12-16T21:50:07.000Z"


def test_deletes_an_unfinished_quiz(
    api: TestClient, bank: dict[str, int], db_session: Session
) -> None:
    api.post("/api/attempts", json=make_quiz(bank) | {"id": str(UUID(int=1))})
    stays = saved_quizzes(db_session)
    api.post("/api/attempts", json=make_quiz(bank, [1]))

    response = api.delete(ADDRESS)
    assert (response.status_code, response.content) == (204, b"")
    assert saved_quizzes(db_session) == stays
    # Now there is no such quiz, for example because another tab was faster.
    assert api.delete(ADDRESS).status_code == 204
    assert saved_quizzes(db_session) == stays


def test_a_quiz_with_an_answer_stays_if_nobody_was_asked(
    api: TestClient, bank: dict[str, int], db_session: Session
) -> None:
    address = f"{ADDRESS}?if_unanswered=true"
    api.post("/api/attempts", json=make_quiz(bank, [1]) | {"id": str(UUID(int=1))})
    stays = saved_quizzes(db_session)
    api.post("/api/attempts", json=make_quiz(bank, [1]))
    saved = saved_quizzes(db_session)
    assert api.delete(address).status_code == 204
    assert saved_quizzes(db_session) == saved

    assert api.delete(ADDRESS).status_code == 204
    api.post("/api/attempts", json=make_quiz(bank))
    assert api.delete(address).status_code == 204
    assert saved_quizzes(db_session) == stays


def test_a_finished_quiz_stays(api: TestClient, bank: dict[str, int], db_session: Session) -> None:
    quiz = make_quiz(bank, [1], [0, 2], [0], finished_at=FINISHED_AT)
    api.post("/api/attempts", json=quiz)
    saved = saved_quizzes(db_session)
    assert api.delete(ADDRESS).status_code == 204
    assert saved_quizzes(db_session) == saved


def test_another_users_quiz_stays(
    api: TestClient,
    session_factory: sessionmaker[Session],
    workos: FakeWorkOS,
    bank: dict[str, int],
    db_session: Session,
) -> None:
    api.post("/api/attempts", json=make_quiz(bank, [1]))
    saved = saved_quizzes(db_session)
    assert open_api(session_factory, workos, "user_2").delete(ADDRESS).status_code == 204
    assert saved_quizzes(db_session) == saved


def test_refuses_an_id_that_no_quiz_can_have(api: TestClient) -> None:
    assert api.delete("/api/attempts/1").status_code == 422


def test_needs_a_session(api: TestClient, bank: dict[str, int], db_session: Session) -> None:
    api.post("/api/attempts", json=make_quiz(bank, [1]))
    saved = saved_quizzes(db_session)
    assert api.delete(ADDRESS, headers={"Cookie": ""}).status_code == 401
    assert saved_quizzes(db_session) == saved


@pytest.mark.parametrize(
    ("before", "after", "address"),
    [
        pytest.param([[1], [0, 2]], [[1], [0, 2], [0]], ADDRESS, id="the last answer"),
        pytest.param([], [[1]], f"{ADDRESS}?if_unanswered=true", id="the first answer"),
    ],
)
def test_waits_for_an_answer_that_comes_at_the_same_moment(
    db_engine: Engine,
    workos: FakeWorkOS,
    committed_bank: dict[str, int],
    before: list[list[int]],
    after: list[list[int]],
    address: str,
) -> None:
    api = open_api(make_session_factory(db_engine), workos)
    api.post("/api/attempts", json=make_quiz(committed_bank, *before))
    with ThreadPoolExecutor() as pool, Session(db_engine) as other_device:
        attempt = other_device.scalars(select(Attempt).with_for_update()).one()
        quiz = SavedQuiz(attempt, load_questions(other_device, attempt))
        save_answers(other_device, quiz, after, None)

        deleted = pool.submit(api.delete, address)
        wait_for_a_blocked_query(db_engine)
        other_device.commit()
        assert deleted.result(timeout=5).status_code == 204
    [saved] = api.get("/api/attempts").json()["attempts"]
    assert [a["selected"] for a in saved["answers"] if a["selected"] is not None] == after
