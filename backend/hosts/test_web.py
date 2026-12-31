from collections.abc import Iterator
from dataclasses import replace
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import Engine

from conftest import FakeWorkOS
from hosts.web import create_app
from shared.db import make_session_factory
from shared.deps import AppDeps

INDEX_HTML = "<!doctype html><title>The app</title>"


def make_deps(db_engine: Engine) -> AppDeps:
    return AppDeps(
        session_factory=make_session_factory(db_engine),
        app_env="test",
        app_version="test",
        content_dir=Path("unused"),
    )


@pytest.fixture
def site(db_engine: Engine, tmp_path: Path) -> Iterator[TestClient]:
    """The app with a small built frontend, as in the production image."""
    (tmp_path / "index.html").write_text(INDEX_HTML)
    (tmp_path / "assets").mkdir()
    (tmp_path / "assets" / "index-abc123.js").write_text("console.log('hi')")
    with TestClient(create_app(make_deps(db_engine), frontend_dir=tmp_path)) as client:
        yield client


def test_health_reports_ok(db_engine: Engine) -> None:
    with TestClient(create_app(make_deps(db_engine))) as client:
        response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "database": "ok"}


def test_without_a_frontend_only_the_api_is_served(db_engine: Engine) -> None:
    with TestClient(create_app(make_deps(db_engine))) as client:
        assert client.get("/", headers={"Accept": "text/html"}).status_code == 404


@pytest.mark.parametrize("path", ["/", "/quiz"])
def test_pages_get_index_html_and_are_checked_each_time(site: TestClient, path: str) -> None:
    response = site.get(path, headers={"Accept": "text/html"})
    assert response.status_code == 200
    assert response.text == INDEX_HTML
    assert response.headers["cache-control"] == "no-cache"


def test_assets_are_kept_for_a_year(site: TestClient) -> None:
    forever = "public, max-age=31536000, immutable"
    response = site.get("/assets/index-abc123.js")
    assert response.status_code == 200
    assert response.headers["cache-control"] == forever

    again = site.get("/assets/index-abc123.js", headers={"If-None-Match": response.headers["etag"]})
    assert again.status_code == 304
    assert again.headers["cache-control"] == forever


def test_a_missing_asset_is_a_404_that_is_not_kept(site: TestClient) -> None:
    response = site.get("/assets/index-old.js")
    assert response.status_code == 404
    assert response.headers["cache-control"] == "no-cache"


def test_the_api_still_answers_and_its_headers_are_unchanged(site: TestClient) -> None:
    response = site.get("/api/health")
    assert response.json() == {"status": "ok", "database": "ok"}
    assert "cache-control" not in response.headers


def test_an_unknown_api_path_is_a_404(site: TestClient) -> None:
    response = site.get("/api/no-such-thing", headers={"Accept": "application/json"})
    assert response.status_code == 404
    assert "cache-control" not in response.headers


def test_an_account_from_signing_in_to_deleting_it(db_engine: Engine, workos: FakeWorkOS) -> None:
    deps = replace(make_deps(db_engine), sign_in=workos.make_deps())
    # https, because the client keeps a Secure cookie back otherwise, as a browser does.
    with TestClient(create_app(deps), "https://testserver", follow_redirects=False) as client:
        page = client.get("/api/sign-in").headers["location"]
        [state] = parse_qs(urlsplit(page).query)["state"]
        assert list(client.cookies) == ["sign-in"]

        back = client.get("/api/sign-in/callback", params={"state": state, "code": "code"})
        assert back.headers["location"] == "/?sign-in=done"
        assert list(client.cookies) == ["session"]

        # The same address again, for example with the Back button.
        again = client.get(back.request.url)
        assert again.headers["location"] == "/?sign-in=failed"
        assert list(client.cookies) == ["session"]

        user = {"id": "user_1", "email": "you@example.com"}
        assert client.get("/api/me").json() == {"user": user}

        assert "session_id=session_1" in client.post("/api/sign-out").json()["url"]
        assert list(client.cookies) == []
        assert client.get("/api/me").json() == {"user": None}
        remembered = {"X-User-Id": "user_1"}
        assert client.get("/api/me", headers=remembered).json() == {"user": None}

        page = client.get("/api/sign-in").headers["location"]
        [state] = parse_qs(urlsplit(page).query)["state"]
        client.get("/api/sign-in/callback", params={"state": state, "code": "code"})
        assert client.delete("/api/me", headers=remembered).status_code == 204
        assert list(client.cookies) == []
        deleted = {"user": None, "deleted": True}
        assert client.get("/api/me", headers=remembered).json() == deleted
