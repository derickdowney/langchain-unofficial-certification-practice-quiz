from http.cookies import SimpleCookie
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

import httpx2
import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import sessionmaker

from conftest import FakeWorkOS
from hosts.web import create_app
from shared.deps import AppDeps
from shared.result import Err
from shared.session import SignInDeps, UserSession

SESSION = UserSession(
    user_id="user_1", session_id="session_1", email="you@example.com", refresh_token="refresh_1"
)


def sign_out(sign_in: SignInDeps | None, cookie: str | None) -> tuple[str, str | None]:
    """Where the page has to go, and the cookie that the browser gets, if it gets one."""
    deps = AppDeps(
        session_factory=sessionmaker(),
        app_env="test",
        app_version="test",
        content_dir=Path("unused"),
        sign_in=sign_in,
    )
    headers = {"Cookie": f"session={cookie}"} if cookie else {}
    response = TestClient(create_app(deps)).post("/api/sign-out", headers=headers)
    assert response.status_code == 200
    new_cookie = SimpleCookie(response.headers.get("set-cookie", "")).get("session")
    return response.json()["url"], new_cookie.value if new_cookie else None


def test_ends_the_session_here_and_leads_to_workos(workos: FakeWorkOS) -> None:
    sign_in = workos.make_deps()
    sign_in.sessions.remember(SESSION)
    url, cookie = sign_out(sign_in, SESSION.seal(sign_in.cookie_key))

    assert cookie == ""
    assert url.startswith("https://api.workos.com/user_management/sessions/logout?")
    assert parse_qs(urlsplit(url).query) == {
        "session_id": ["session_1"],
        "return_to": ["https://testserver/"],
    }
    # So it also works while WorkOS doesn't answer.
    assert workos.requests == []

    # A copy of the cookie is of no use either, once WorkOS has ended the session.
    workos.respond = lambda _: httpx2.Response(400, json={"error": "invalid_grant"})
    assert sign_in.sessions.check(SESSION) == Err("ended")


@pytest.mark.parametrize("on", [True, False])
def test_an_unreadable_cookie_is_just_deleted(workos: FakeWorkOS, on: bool) -> None:
    assert sign_out(workos.make_deps() if on else None, "nonsense") == ("/", "")


def test_a_request_without_the_cookie_changes_nothing(workos: FakeWorkOS) -> None:
    # It may come from another website.
    assert sign_out(workos.make_deps(), None) == ("/", None)
