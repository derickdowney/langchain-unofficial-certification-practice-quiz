import json
from http.cookies import SimpleCookie

import pytest
from cryptography.fernet import Fernet
from starlette.responses import Response

from shared.session import (
    SESSION_COOKIE,
    STARTED_COOKIE,
    CookieKind,
    StartedSignIn,
    UserSession,
)

KEY = Fernet(Fernet.generate_key())
SESSION = UserSession(
    user_id="user_1", session_id="session_1", email="you@example.com", refresh_token="refresh_1"
)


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
