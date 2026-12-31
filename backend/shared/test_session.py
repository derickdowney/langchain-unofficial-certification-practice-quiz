import json
import time
from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from http.cookies import SimpleCookie
from typing import Annotated, Any

import httpx2
import pytest
from cryptography.fernet import Fernet
from fastapi import Depends, FastAPI, Response
from fastapi.testclient import TestClient

from conftest import FakeWorkOS
from shared.result import Err, Ok
from shared.session import (
    SESSION_COOKIE,
    STARTED_COOKIE,
    CookieKind,
    Sessions,
    SignInDeps,
    StartedSignIn,
    UserSession,
    make_optional_user,
    make_require_user,
)

KEY = Fernet(Fernet.generate_key())
SESSION = UserSession(
    user_id="user_1", session_id="session_1", email="you@example.com", refresh_token="refresh_1"
)
# The same user on another device.
LAPTOP = SESSION.model_copy(update={"session_id": "session_2", "refresh_token": "laptop"})


def seal(data: object) -> str:
    return KEY.encrypt(json.dumps(data).encode()).decode()


def test_a_sealed_session_can_be_opened_again() -> None:
    sealed = SESSION.seal(KEY)
    assert "you@example.com" not in sealed
    assert UserSession.unseal(sealed, KEY) == SESSION


def test_a_newer_version_may_add_a_field() -> None:
    # After a rollback, the older code gets its cookies.
    assert UserSession.unseal(seal({**SESSION.model_dump(), "new": 1}), KEY) == SESSION


@pytest.mark.parametrize(
    "cookie",
    [
        "",
        "nonsense",
        "ü",
        SESSION.seal(Fernet(Fernet.generate_key())),
        SESSION.seal(KEY)[:-4],
        seal({"user_id": "user_1"}),
        seal(None),
    ],
)
def test_any_other_cookie_is_no_session(cookie: str) -> None:
    assert UserSession.unseal(cookie, KEY) is None


def test_a_session_in_a_log_shows_nothing_personal() -> None:
    assert repr(SESSION) == "UserSession(user_id='user_1', session_id='session_1')"


def test_a_started_sign_in_fits_in_a_cookie() -> None:
    started = StartedSignIn(state="a-state_1", code_verifier="a-verifier_1")
    assert StartedSignIn.from_cookie(started.to_cookie()) == started


@pytest.mark.parametrize("cookie", [None, "", "nonsense", ".verifier", "state."])
def test_any_other_cookie_is_no_started_sign_in(cookie: str | None) -> None:
    assert StartedSignIn.from_cookie(cookie) is None


@pytest.mark.parametrize(
    ("kind", "path", "max_age"),
    [(SESSION_COOKIE, "/api", "31536000"), (STARTED_COOKIE, "/api/sign-in", "3600")],
)
def test_the_cookies_are_out_of_reach_for_scripts_and_other_sites(
    kind: CookieKind, path: str, max_age: str
) -> None:
    response = Response()
    kind.set(response, "value")
    cookie = SimpleCookie(response.headers["set-cookie"])[kind.name]
    assert cookie.value == "value"
    assert cookie["path"] == path
    assert cookie["max-age"] == max_age
    assert cookie["samesite"] == "lax"
    assert cookie["httponly"] is True
    assert cookie["secure"] is True

    # A browser only deletes the cookie if the path is the same.
    response = Response()
    kind.delete(response)
    cookie = SimpleCookie(response.headers["set-cookie"])[kind.name]
    assert (cookie.value, cookie["path"], cookie["max-age"]) == ("", path, "0")


def with_token(refresh_token: str) -> UserSession:
    return SESSION.model_copy(update={"refresh_token": refresh_token})


class Clock:
    now = 1_000_000.0

    def __call__(self) -> float:
        return self.now


@pytest.fixture
def clock() -> Clock:
    return Clock()


@pytest.fixture
def sessions(workos: FakeWorkOS, clock: Clock) -> Sessions:
    return Sessions(workos.make_deps().workos, clock)


def end(request: httpx2.Request) -> httpx2.Response:
    return httpx2.Response(400, json={"error": "invalid_grant"})


def hang(request: httpx2.Request) -> httpx2.Response:
    raise httpx2.ReadTimeout("no answer", request=request)


def be_unreachable(request: httpx2.Request) -> httpx2.Response:
    raise httpx2.ConnectError("no connection", request=request)


def test_workos_is_asked_every_five_minutes(
    workos: FakeWorkOS, sessions: Sessions, clock: Clock
) -> None:
    sessions.remember(SESSION)
    clock.now += 299
    assert sessions.check(SESSION) == Ok(SESSION)
    assert len(workos.requests) == 0

    clock.now += 2
    assert sessions.check(SESSION) == Ok(with_token("refresh_2"))
    assert len(workos.requests) == 1

    clock.now += 299
    assert sessions.check(with_token("refresh_2")) == Ok(with_token("refresh_2"))
    assert len(workos.requests) == 1


def test_a_server_that_does_not_know_a_session_asks_once(
    workos: FakeWorkOS, sessions: Sessions
) -> None:
    assert sessions.check(SESSION) == Ok(with_token("refresh_2"))
    assert sessions.check(with_token("refresh_2")) == Ok(with_token("refresh_2"))
    assert len(workos.requests) == 1


def test_a_browser_that_never_got_the_new_token_stays_signed_in(
    workos: FakeWorkOS, sessions: Sessions, clock: Clock
) -> None:
    sessions.check(SESSION)
    assert sessions.check(SESSION) == Ok(with_token("refresh_2"))
    clock.now += 301
    assert sessions.check(SESSION) == Ok(with_token("refresh_3"))
    assert len(workos.requests) == 2


def test_two_requests_at_once_ask_once(workos: FakeWorkOS, sessions: Sessions) -> None:
    def take_a_moment(request: httpx2.Request) -> httpx2.Response:
        time.sleep(0.05)
        return workos.give_session(request)

    workos.respond = take_a_moment
    with ThreadPoolExecutor() as threads:
        results = list(threads.map(sessions.check, [SESSION, SESSION]))
    assert results == [Ok(with_token("refresh_2"))] * 2
    assert len(workos.requests) == 1


@pytest.mark.parametrize(
    "respond",
    [
        lambda _: httpx2.Response(500),
        lambda _: httpx2.Response(503),
        lambda _: httpx2.Response(429),
        lambda _: httpx2.Response(401, json={"error": "invalid_client"}),
        lambda _: httpx2.Response(400, json={"error": "invalid_request"}),
        hang,
        be_unreachable,
    ],
)
def test_an_outage_ends_no_session(
    workos: FakeWorkOS,
    sessions: Sessions,
    respond: Callable[[httpx2.Request], httpx2.Response],
) -> None:
    workos.respond = respond
    assert sessions.check(SESSION) == Err("no_answer")
    # It isn't remembered, so the next request asks again.
    workos.respond = workos.give_session
    assert sessions.check(SESSION) == Ok(with_token("refresh_2"))


def test_a_session_can_end_elsewhere(workos: FakeWorkOS, sessions: Sessions, clock: Clock) -> None:
    sessions.remember(SESSION)
    workos.respond = end
    assert sessions.check(SESSION) == Ok(SESSION)
    clock.now += 301
    assert sessions.check(SESSION) == Err("ended")


def test_a_forgotten_session_counts_with_none_of_its_tokens(
    workos: FakeWorkOS, sessions: Sessions
) -> None:
    sessions.check(SESSION)
    sessions.remember(LAPTOP)
    sessions.forget(SESSION)
    workos.respond = end
    assert sessions.check(SESSION) == Err("ended")
    assert sessions.check(with_token("refresh_2")) == Err("ended")
    assert sessions.check(LAPTOP) == Ok(LAPTOP)


def test_a_deleted_user_is_forgotten_on_all_devices(workos: FakeWorkOS, sessions: Sessions) -> None:
    somebody_else = LAPTOP.model_copy(update={"user_id": "user_2", "refresh_token": "other"})
    for session in (SESSION, LAPTOP, somebody_else):
        sessions.remember(session)
    sessions.forget_user("user_1")
    workos.respond = end
    assert sessions.check(SESSION) == Err("ended")
    assert sessions.check(LAPTOP) == Err("ended")
    assert sessions.check(somebody_else) == Ok(somebody_else)


def test_the_oldest_answer_is_forgotten_first(
    workos: FakeWorkOS, sessions: Sessions, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(Sessions, "REMEMBERED", 2)
    for token in "abac":
        sessions.remember(with_token(token))
    workos.respond = hang
    assert [t for t in "abc" if sessions.check(with_token(t)) == Err("no_answer")] == ["b"]


def ask(
    sign_in: SignInDeps | None, path: str, cookie: str | None, **headers: str
) -> tuple[int, Any, str | None]:
    """The status, the answer, and the cookie that the browser gets, if it gets one."""
    app = FastAPI()

    @app.get("/for-everybody")
    def for_everybody(
        user: Annotated[UserSession | None, Depends(make_optional_user(sign_in))],
    ) -> str | None:
        return user.user_id if user else None

    @app.get("/for-users")
    def for_users(user: Annotated[UserSession, Depends(make_require_user(sign_in))]) -> str:
        return user.user_id

    if cookie:
        headers["Cookie"] = f"session={cookie}"
    response = TestClient(app).get(path, headers=headers)
    assert response.headers["cache-control"] == "no-store"
    new_cookie = SimpleCookie(response.headers.get("set-cookie", "")).get("session")
    return response.status_code, response.json(), new_cookie.value if new_cookie else None


NOBODY = {"/for-everybody": (200, None), "/for-users": (401, {"detail": "Nobody is signed in"})}


@pytest.mark.parametrize("path", NOBODY)
def test_a_route_gets_the_user_and_renews_the_cookie(workos: FakeWorkOS, path: str) -> None:
    sign_in = workos.make_deps()
    status, answer, cookie = ask(sign_in, path, SESSION.seal(sign_in.cookie_key))
    assert (status, answer) == (200, "user_1")
    assert cookie is not None
    assert UserSession.unseal(cookie, sign_in.cookie_key) == with_token("refresh_2")

    # The browser has the latest token now, so it needs no new cookie.
    assert ask(sign_in, path, cookie) == (200, "user_1", None)


@pytest.mark.parametrize("path", NOBODY)
def test_a_cookie_that_does_not_count_is_deleted(workos: FakeWorkOS, path: str) -> None:
    sign_in = workos.make_deps()
    for cookie in ("nonsense", SESSION.seal(KEY)):
        assert ask(sign_in, path, cookie) == (*NOBODY[path], "")
    assert len(workos.requests) == 0

    workos.respond = end
    assert ask(sign_in, path, SESSION.seal(sign_in.cookie_key)) == (*NOBODY[path], "")


@pytest.mark.parametrize("path", NOBODY)
def test_a_visitor_without_a_cookie_is_nobody(workos: FakeWorkOS, path: str) -> None:
    assert ask(workos.make_deps(), path, None) == (*NOBODY[path], None)
    assert len(workos.requests) == 0


def test_a_page_can_say_whose_account_it_means(workos: FakeWorkOS) -> None:
    sign_in = workos.make_deps()
    sign_in.sessions.remember(SESSION)
    cookie = SESSION.seal(sign_in.cookie_key)
    assert ask(sign_in, "/for-users", cookie, **{"X-User-Id": "user_1"}) == (200, "user_1", None)

    # The one who is signed in now stays signed in.
    status, _, new_cookie = ask(sign_in, "/for-users", cookie, **{"X-User-Id": "user_2"})
    assert (status, new_cookie) == (401, None)
    assert ask(sign_in, "/for-users", None, **{"X-User-Id": "user_1"})[0] == 401


@pytest.mark.parametrize("path", NOBODY)
def test_the_cookie_outlasts_an_outage(workos: FakeWorkOS, path: str) -> None:
    sign_in = workos.make_deps()
    workos.respond = hang
    status, _, cookie = ask(sign_in, path, SESSION.seal(sign_in.cookie_key))
    assert (status, cookie) == (503, None)


@pytest.mark.parametrize("path", NOBODY)
def test_nobody_is_signed_in_while_sign_in_is_off(path: str) -> None:
    assert ask(None, path, SESSION.seal(KEY)) == (*NOBODY[path], None)
