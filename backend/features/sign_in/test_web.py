from http.cookies import SimpleCookie
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

from fastapi.testclient import TestClient
from sqlalchemy.orm import sessionmaker

from conftest import FakeWorkOS
from hosts.web import create_app
from shared.deps import AppDeps
from shared.session import SignInDeps, StartedSignIn


def make_client(sign_in: SignInDeps | None) -> TestClient:
    deps = AppDeps(
        session_factory=sessionmaker(),
        app_env="test",
        app_version="test",
        content_dir=Path("unused"),
        sign_in=sign_in,
    )
    return TestClient(create_app(deps), follow_redirects=False)


def test_leads_to_the_page_of_workos(workos: FakeWorkOS) -> None:
    response = make_client(workos.make_deps()).get("/api/sign-in")

    assert response.status_code == 302
    address = urlsplit(response.headers["location"])
    assert address.netloc == "api.workos.com"
    asked = {name: value for name, [value] in parse_qs(address.query).items()}
    assert asked["client_id"] == "client_test"
    assert asked["provider"] == "authkit"
    assert asked["redirect_uri"] == "https://testserver/api/sign-in/callback"
    assert asked["code_challenge_method"] == "S256"

    # The browser keeps what the callback compares, and the verifier isn't in the address.
    cookie = SimpleCookie(response.headers["set-cookie"])["sign-in"].value
    started = StartedSignIn.from_cookie(cookie)
    assert started is not None
    assert started.state == asked["state"]
    assert started.code_verifier not in response.headers["location"]

    # So it also works while WorkOS doesn't answer.
    assert workos.requests == []


def test_each_sign_in_has_its_own_state(workos: FakeWorkOS) -> None:
    client = make_client(workos.make_deps())
    [first, second] = [client.get("/api/sign-in").headers["location"] for _ in range(2)]
    assert first != second


def test_leads_back_to_the_start_page_if_sign_in_is_off() -> None:
    response = make_client(None).get("/api/sign-in")
    assert response.status_code == 302
    assert response.headers["location"] == "/?sign-in=failed"
    assert "set-cookie" not in response.headers
