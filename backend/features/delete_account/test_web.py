from uuid import UUID

import httpx2
import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session, sessionmaker

from conftest import FakeWorkOS, make_quiz, open_api, saved_quizzes
from shared.result import Err, Ok
from shared.session import UserSession

USER = {"id": "user_1", "email": "you@example.com"}


def save_quizzes(api: TestClient, bank: dict[str, int]) -> None:
    """An unfinished one, and a finished one."""
    for number, answers in enumerate([[[1]], [[1], [0, 2], [0]]]):
        quiz = make_quiz(bank, *answers) | {"id": str(UUID(int=number))}
        assert api.post("/api/attempts", json=quiz).status_code == 200


def cookies(response: httpx2.Response) -> list[str]:
    """What the browser is told to do with its cookies."""
    return [cookie.partition(";")[0] for cookie in response.headers.get_list("set-cookie")]


def test_deletes_everything_of_this_user(
    api: TestClient,
    session_factory: sessionmaker[Session],
    workos: FakeWorkOS,
    bank: dict[str, int],
    db_session: Session,
) -> None:
    save_quizzes(open_api(session_factory, workos, "user_2"), bank)
    stays = saved_quizzes(db_session)
    save_quizzes(api, bank)

    response = api.delete("/api/me")
    assert (response.status_code, response.content) == (204, b"")
    assert cookies(response) == ['session=""']
    assert saved_quizzes(db_session) == stays
    assert workos.deleted == {"user_1"}

    # A copy of the cookie is of no use either.
    assert api.get("/api/me").json() == {"user": None}


def test_an_account_without_a_quiz_can_be_deleted_too(api: TestClient, workos: FakeWorkOS) -> None:
    assert api.delete("/api/me").status_code == 204
    assert workos.deleted == {"user_1"}


# None is no answer at all. A 404 without a code isn't about the user.
@pytest.mark.parametrize("status", [503, 429, 404, None])
def test_if_workos_fails_the_visitor_is_still_signed_in_and_can_try_again(
    api: TestClient,
    workos: FakeWorkOS,
    bank: dict[str, int],
    db_session: Session,
    status: int | None,
) -> None:
    save_quizzes(api, bank)
    left: list[object] = []

    def fail(request: httpx2.Request) -> httpx2.Response:
        left.extend(saved_quizzes(db_session))
        if status is None:
            raise httpx2.ReadTimeout("no answer", request=request)
        return httpx2.Response(status)

    workos.respond = fail
    response = api.delete("/api/me")
    assert (response.status_code, cookies(response)) == (503, [])
    # They go first. Without the user, nobody could delete them any more.
    assert (len(workos.requests), left) == (1, [])
    assert api.get("/api/me").json() == {"user": USER}

    workos.respond = workos.answer
    assert api.delete("/api/me").status_code == 204
    assert workos.deleted == {"user_1"}


def test_trying_again_works_if_the_first_answer_got_lost(
    api: TestClient, workos: FakeWorkOS
) -> None:
    # Another server has deleted the user. This one doesn't know it yet.
    workos.deleted.add("user_1")
    response = api.delete("/api/me")
    assert (response.status_code, cookies(response)) == (204, ['session=""'])


# Nobody is signed in, or the page shows the account of somebody else.
@pytest.mark.parametrize("headers", [{"Cookie": ""}, {"X-User-Id": "user_2"}])
def test_nobody_else_can_delete_it(
    api: TestClient,
    workos: FakeWorkOS,
    bank: dict[str, int],
    db_session: Session,
    headers: dict[str, str],
) -> None:
    save_quizzes(api, bank)
    saved = saved_quizzes(db_session)
    response = api.delete("/api/me", headers=headers)
    assert (response.status_code, cookies(response)) == (401, [])
    assert saved_quizzes(db_session) == saved
    assert workos.requests == []


def test_the_sessions_on_every_device_are_over(
    session_factory: sessionmaker[Session], workos: FakeWorkOS
) -> None:
    sign_in = workos.make_deps()

    def signed_in(user_id: str) -> UserSession:
        session = UserSession(
            user_id=user_id, session_id="session_2", email="", refresh_token=f"of {user_id}"
        )
        sign_in.sessions.remember(session)
        return session

    laptop, somebody_else = signed_in("user_1"), signed_in("user_2")
    open_api(session_factory, workos, sign_in=sign_in).delete("/api/me")

    assert sign_in.sessions.check(laptop) == Err("ended")
    assert sign_in.sessions.check(somebody_else) == Ok(somebody_else)


def test_a_cookie_that_was_renewed_just_before_goes_too(
    session_factory: sessionmaker[Session], workos: FakeWorkOS
) -> None:
    response = open_api(session_factory, workos, just_checked=False).delete("/api/me")
    assert (response.status_code, cookies(response)) == (204, ['session=""'])
    assert response.headers["cache-control"] == "no-store"


def test_a_cookie_that_was_renewed_just_before_arrives_if_workos_then_fails(
    session_factory: sessionmaker[Session], workos: FakeWorkOS
) -> None:
    def respond(request: httpx2.Request) -> httpx2.Response:
        return httpx2.Response(503) if request.method == "DELETE" else workos.answer(request)

    workos.respond = respond
    api = open_api(session_factory, workos, just_checked=False)
    response = api.delete("/api/me")
    [cookie] = cookies(response)
    # The older one doesn't count any more, so this one keeps the visitor signed in.
    assert (response.status_code, cookie != 'session=""') == (503, True)
    assert response.headers["cache-control"] == "no-store"
    assert api.get("/api/me", headers={"Cookie": cookie}).json() == {"user": USER}
