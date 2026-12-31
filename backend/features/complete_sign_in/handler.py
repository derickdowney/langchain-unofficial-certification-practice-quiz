"""Finish a sign-in: check that it started in this browser, then exchange WorkOS's one-time code."""

import secrets
from collections.abc import Callable
from dataclasses import dataclass
from typing import Literal

from shared.result import Err, Ok, Result
from shared.session import StartedSignIn, UserSession

# Why nobody is signed in now. Visitors read the same sentence for each, but the traces tell them
# apart: `failed` means that something is broken.
type Failure = Literal["not_started_here", "cancelled", "failed"]


@dataclass(frozen=True)
class Callback:
    """What WorkOS sent the visitor back with: `code`, or `error` if it has none."""

    state: str | None
    code: str | None
    error: str | None


class CompleteSignIn:
    def __init__(self, exchange_code: Callable[[str, str], UserSession | None]) -> None:
        self._exchange_code = exchange_code

    def __call__(
        self, callback: Callback, started: StartedSignIn | None
    ) -> Result[UserSession, Failure]:
        # Without this, a link could sign a visitor in to the account of whoever made the link.
        if started is None or not _same(callback.state or "", started.state):
            return Err("not_started_here")
        if callback.error == "access_denied":
            return Err("cancelled")
        if callback.code is None:
            return Err("failed")
        session = self._exchange_code(callback.code, started.code_verifier)
        return Err("failed") if session is None else Ok(session)


def _same(one: str, other: str) -> bool:
    # As bytes, because compare_digest refuses text with other characters than ASCII.
    return secrets.compare_digest(one.encode(), other.encode())
