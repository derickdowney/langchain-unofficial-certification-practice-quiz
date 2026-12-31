"""Who is signed in: the session in its cookie, the check whether it still counts, and what the
app needs to sign someone in.

The visitor signs in at WorkOS (`plan/spec/sign-in.md`). `sign_in` sends them there, and
`complete_sign_in` turns what they come back with into a `UserSession`. A route that needs to know
the user depends on `make_require_user` or `make_optional_user`.
"""

import time
from collections.abc import Callable
from dataclasses import dataclass
from threading import Lock
from typing import TYPE_CHECKING, Literal, Self

from cryptography.fernet import Fernet, InvalidToken
from fastapi import HTTPException, Request, Response, status
from pydantic import BaseModel, Field, ValidationError

from shared.result import Err, Ok, Result
from shared.telemetry import set_attributes

if TYPE_CHECKING:
    # Only the types: the SDK takes 0.3 seconds to load, and most visitors never sign in.
    from workos import WorkOSClient
    from workos.user_management.models import AuthenticateResponse


@dataclass(frozen=True)
class SignInDeps:
    """What signing in needs. The app has none if the WORKOS_ settings are missing."""

    # Makes the client at the first call, because that loads the SDK.
    workos: Callable[[], WorkOSClient]
    sessions: Sessions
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


@dataclass(frozen=True)
class Confirmed:
    """A session as WorkOS last gave it, and until when nobody needs to ask again."""

    session: UserSession
    until: float


class Sessions:
    """Asks WorkOS whether a session still counts, at most every five minutes for each one.

    So a session that has ended elsewhere goes on for up to five minutes here. Every server
    remembers its own answers.
    """

    CONFIRMED_FOR = 5 * 60
    REMEMBERED = 10_000

    def __init__(
        self,
        workos: Callable[[], WorkOSClient],
        # Not time.monotonic, which may stand still while Lambda pauses the app.
        clock: Callable[[], float] = time.time,
    ) -> None:
        self._workos = workos
        self._clock = clock
        # By refresh token, the oldest answer first.
        self._confirmed: dict[str, Confirmed] = {}
        # One for all sessions is enough: Lambda gives a server only one request at a time.
        self._lock = Lock()

    def check(self, session: UserSession) -> Result[UserSession, Literal["ended", "no_answer"]]:
        """Give the session as WorkOS has it now, perhaps with a new refresh token."""
        with self._lock:
            known = self._confirmed.get(session.refresh_token)
            if known and self._clock() < known.until:
                return Ok(known.session)
            # If WorkOS has replaced the token, but the browser never got the new one, only this
            # server has it.
            result = self._renew(known.session if known else session)
            if isinstance(result, Ok):
                self._remember(result.value, session.refresh_token)
            return result

    def remember(self, session: UserSession) -> None:
        """Count a session as confirmed that WorkOS has just started."""
        with self._lock:
            self._remember(session, session.refresh_token)

    def forget(self, session: UserSession) -> None:
        self._forget(lambda known: known.session_id == session.session_id)

    def forget_user(self, user_id: str) -> None:
        """Forget every session of a user who was deleted, from all of their devices."""
        self._forget(lambda known: known.user_id == user_id)

    def _forget(self, is_over: Callable[[UserSession], bool]) -> None:
        with self._lock:
            self._confirmed = {
                token: known
                for token, known in self._confirmed.items()
                if not is_over(known.session)
            }

    def _renew(self, session: UserSession) -> Result[UserSession, Literal["ended", "no_answer"]]:
        workos = self._workos()
        # Imported here, because the SDK is slow to load. The line above has just done it.
        from workos import BadRequestError, WorkOSError

        try:
            answer = workos.user_management.authenticate_with_refresh_token(
                refresh_token=session.refresh_token
            )
        except BadRequestError as error:
            # Only this one means that it's over: signed out, too old, or the user is deleted.
            return Err("ended" if error.error == "invalid_grant" else "no_answer")
        except WorkOSError:
            return Err("no_answer")
        return Ok(UserSession.from_workos(answer))

    def _remember(self, session: UserSession, asked_with: str) -> None:
        """Remember it by its token, and by the one in the cookie, which may be older."""
        confirmed = Confirmed(session, until=self._clock() + self.CONFIRMED_FOR)
        for token in {asked_with, session.refresh_token}:
            self._confirmed.pop(token, None)
            self._confirmed[token] = confirmed
        while len(self._confirmed) > self.REMEMBERED:
            del self._confirmed[next(iter(self._confirmed))]


def make_optional_user(
    sign_in: SignInDeps | None,
) -> Callable[[Request, Response], UserSession | None]:
    """Make a FastAPI dependency for a route that also answers visitors without an account.

    The route must return a model, and not a `Response` of its own: FastAPI would drop the headers
    that are set here.
    """

    def optional_user(request: Request, response: Response) -> UserSession | None:
        response.headers["Cache-Control"] = "no-store"
        cookie = request.cookies.get(SESSION_COOKIE.name)
        if sign_in is None or cookie is None:
            return None

        session = UserSession.unseal(cookie, sign_in.cookie_key)
        result = sign_in.sessions.check(session) if session else Err("ended")
        if isinstance(result, Ok):
            user = result.value
            if session and user.refresh_token != session.refresh_token:
                SESSION_COOKIE.set(response, user.seal(sign_in.cookie_key))
            set_attributes({"user.id": user.user_id})
            return user
        if result.error == "no_answer":
            # The cookie stays, so the visitor is still signed in once WorkOS answers again.
            raise HTTPException(
                status.HTTP_503_SERVICE_UNAVAILABLE,
                "Can't check right now who is signed in",
                headers=dict(response.headers),
            )
        SESSION_COOKIE.delete(response)
        return None

    return optional_user


def make_require_user(sign_in: SignInDeps | None) -> Callable[[Request, Response], UserSession]:
    """Make a FastAPI dependency for a route that needs an account. It answers 401 without one.

    A page can say in the header `X-User-Id` whose account it means. If somebody else has signed in
    since, in another tab, that's a 401 too. Otherwise a quiz could end up in the wrong account.
    """
    optional_user = make_optional_user(sign_in)

    def require_user(request: Request, response: Response) -> UserSession:
        user = optional_user(request, response)
        meant = request.headers.get("X-User-Id")
        if user is None or meant not in (None, user.user_id):
            # An exception doesn't take the response's headers along by itself.
            raise HTTPException(
                status.HTTP_401_UNAUTHORIZED,
                "Somebody else is signed in" if user else "Nobody is signed in",
                headers=dict(response.headers),
            )
        return user

    return require_user
