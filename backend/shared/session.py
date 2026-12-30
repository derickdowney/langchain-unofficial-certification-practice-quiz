"""Who is signed in: the session in its cookie, and what the app needs to sign someone in.

The visitor signs in at WorkOS (`plan/spec/sign-in.md`). `sign_in` sends them there, and
`complete_sign_in` turns what they come back with into a `UserSession`.
"""

from collections.abc import Callable
from dataclasses import dataclass
from typing import TYPE_CHECKING, Self

from cryptography.fernet import Fernet, InvalidToken
from pydantic import BaseModel, Field, ValidationError
from starlette.responses import Response

if TYPE_CHECKING:
    # Only the types: the SDK takes 0.3 seconds to load, and most visitors never sign in.
    from workos import WorkOSClient
    from workos.user_management.models import AuthenticateResponse


@dataclass(frozen=True)
class SignInDeps:
    """What signing in needs. The app has none if the WORKOS_ settings are missing."""

    # Makes the client at the first call, because that loads the SDK.
    workos: Callable[[], WorkOSClient]
    cookie_key: Fernet
    redirect_uri: str


@dataclass(frozen=True)
class CookieKind:
    """A cookie that no JavaScript can read, and that browsers send only to `path`, over HTTPS.

    For http://localhost they make an exception.
    """

    name: str
    path: str
    max_age: int  # Seconds

    def set(self, response: Response, value: str) -> None:
        response.set_cookie(
            self.name,
            value,
            max_age=self.max_age,
            path=self.path,
            secure=True,
            httponly=True,
            samesite="lax",
        )

    def delete(self, response: Response) -> None:
        response.delete_cookie(
            self.name, path=self.path, secure=True, httponly=True, samesite="lax"
        )


SESSION_COOKIE = CookieKind("session", path="/api", max_age=365 * 24 * 60 * 60)
STARTED_COOKIE = CookieKind("sign-in", path="/api/sign-in", max_age=60 * 60)


@dataclass(frozen=True)
class StartedSignIn:
    """What a sign-in has to come back with. It's in `STARTED_COOKIE` while the visitor is away."""

    state: str
    code_verifier: str

    def to_cookie(self) -> str:
        return f"{self.state}.{self.code_verifier}"

    @classmethod
    def from_cookie(cls, cookie: str | None) -> Self | None:
        state, _, code_verifier = (cookie or "").partition(".")
        return cls(state, code_verifier) if state and code_verifier else None


class UserSession(BaseModel, frozen=True):
    """A signed-in user. `SESSION_COOKIE` holds it, sealed, so that only the server can read it.

    New fields need a default: a browser keeps its cookie for up to a year.
    """

    user_id: str
    session_id: str
    # Neither may end up in a log or a trace.
    email: str = Field(repr=False)
    refresh_token: str = Field(repr=False)

    @classmethod
    def from_workos(cls, answer: AuthenticateResponse) -> Self:
        import jwt

        # Only the token has the session's ID. It comes straight from WorkOS over HTTPS, so its
        # signature needs no check.
        claims = jwt.decode(answer.access_token, options={"verify_signature": False})
        return cls(
            user_id=answer.user.id,
            session_id=claims["sid"],
            email=answer.user.email,
            refresh_token=answer.refresh_token,
        )

    def seal(self, key: Fernet) -> str:
        return key.encrypt(self.model_dump_json().encode()).decode()

    @classmethod
    def unseal(cls, cookie: str, key: Fernet) -> Self | None:
        """Give None for a cookie that this server can't read, or that has too little in it."""
        try:
            return cls.model_validate_json(key.decrypt(cookie.encode()))
        except InvalidToken, ValidationError:
            return None
