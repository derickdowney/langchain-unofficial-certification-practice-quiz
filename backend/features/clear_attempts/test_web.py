from uuid import UUID

from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session, sessionmaker

from conftest import QUIZ_ID, FakeWorkOS, make_quiz, open_api, saved_quizzes
from shared.models import Attempt, AttemptAnswer

FINISHED_AT = "2026-12-16T21:50:07.000Z"


def test_deletes_the_finished_quizzes_of_this_user(
    api: TestClient,
    session_factory: sessionmaker[Session],
    workos: FakeWorkOS,
    bank: dict[str, int],
    db_session: Session,
) -> None:
    finished = make_quiz(bank, [1], [0, 2], [0], finished_at=FINISHED_AT)
    other = open_api(session_factory, workos, "user_2")
    other.post("/api/attempts", json=finished)
    api.post("/api/attempts", json=make_quiz(bank, [1]))
    stays = saved_quizzes(db_session)
    for number in (1, 2):
        api.post("/api/attempts", json=finished | {"id": str(UUID(int=number))})

    response = api.delete("/api/attempts")
    assert (response.status_code, response.content) == (204, b"")
    # The unfinished one is still there, and so is the other user's.
    assert saved_quizzes(db_session) == stays
    left = select(Attempt.user_id, Attempt.quiz_id).order_by(Attempt.id)
    assert db_session.execute(left).all() == [("user_2", UUID(QUIZ_ID)), ("user_1", UUID(QUIZ_ID))]
    assert len(db_session.scalars(select(AttemptAnswer.position)).all()) == 6

    # A second click, or a second tab.
    assert api.delete("/api/attempts").status_code == 204
    assert saved_quizzes(db_session) == stays


def test_needs_a_session(api: TestClient, bank: dict[str, int], db_session: Session) -> None:
    api.post("/api/attempts", json=make_quiz(bank, [1], [0, 2], [0], finished_at=FINISHED_AT))
    saved = saved_quizzes(db_session)
    assert api.delete("/api/attempts", headers={"Cookie": ""}).status_code == 401
    assert saved_quizzes(db_session) == saved


def test_a_new_cookie_arrives_without_a_body_too(
    session_factory: sessionmaker[Session], workos: FakeWorkOS
) -> None:
    response = open_api(session_factory, workos, just_checked=False).delete("/api/attempts")
    assert response.status_code == 204
    assert response.headers["set-cookie"].startswith("session=")
    assert response.headers["cache-control"] == "no-store"
