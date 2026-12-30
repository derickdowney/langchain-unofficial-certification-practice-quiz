import pytest

from features.complete_sign_in.handler import Callback, CompleteSignIn
from shared.result import Err, Ok
from shared.session import StartedSignIn, UserSession

STARTED = StartedSignIn(state="state", code_verifier="verifier")
SESSION = UserSession(
    user_id="user_1", session_id="session_1", email="you@example.com", refresh_token="refresh_1"
)


class Exchange:
    """Notes what it was asked to exchange, and gives back `session`."""

    def __init__(self, session: UserSession | None) -> None:
        self.session = session
        self.asked: list[tuple[str, str]] = []

    def __call__(self, code: str, code_verifier: str) -> UserSession | None:
        self.asked.append((code, code_verifier))
        return self.session


def test_exchanges_the_code_for_a_session() -> None:
    exchange = Exchange(SESSION)
    result = CompleteSignIn(exchange)(Callback("state", "code", None), STARTED)
    assert result == Ok(SESSION)
    assert exchange.asked == [("code", "verifier")]


def test_fails_if_workos_gives_no_session_for_the_code() -> None:
    result = CompleteSignIn(Exchange(None))(Callback("state", "code", None), STARTED)
    assert result == Err("failed")


@pytest.mark.parametrize(
    ("callback", "started", "failure"),
    [
        (Callback("state", "code", None), None, "not_started_here"),
        (Callback("other", "code", None), STARTED, "not_started_here"),
        (Callback("ü", "code", None), STARTED, "not_started_here"),
        (Callback(None, "code", None), STARTED, "not_started_here"),
        (Callback("other", None, "access_denied"), STARTED, "not_started_here"),
        (Callback("state", None, "access_denied"), STARTED, "cancelled"),
        (Callback("state", None, "server_error"), STARTED, "failed"),
        (Callback("state", None, None), STARTED, "failed"),
    ],
)
def test_asks_workos_nothing_without_a_code_for_this_browser(
    callback: Callback, started: StartedSignIn | None, failure: str
) -> None:
    exchange = Exchange(SESSION)
    assert CompleteSignIn(exchange)(callback, started) == Err(failure)
    assert exchange.asked == []
