from functools import partial
from typing import Annotated

from fastapi import APIRouter, Cookie, status
from fastapi.responses import RedirectResponse

from features.complete_sign_in.handler import Callback, CompleteSignIn
from shared.deps import AppDeps
from shared.result import Err
from shared.session import (
    SESSION_COOKIE,
    STARTED_COOKIE,
    SignInDeps,
    StartedSignIn,
    UserSession,
)
from shared.telemetry import set_attributes


def exchange_code(sign_in: SignInDeps, code: str, code_verifier: str) -> UserSession | None:
    workos = sign_in.workos()
    # Imported here, because the SDK is slow to load. The line above has just done it.
    from workos import WorkOSError

    try:
        answer = workos.user_management.authenticate_with_code(
            code=code, code_verifier=code_verifier
        )
    except WorkOSError:
        # It refused the code, or it's down. Its message can hold the code, so it isn't recorded.
        # The call has a span of its own, with the status.
        return None
    return UserSession.from_workos(answer)


def make_router(deps: AppDeps) -> APIRouter:
    router = APIRouter()

    @router.get(
        "/sign-in/callback", status_code=status.HTTP_302_FOUND, response_class=RedirectResponse
    )
    def complete_sign_in(
        state: str | None = None,
        code: str | None = None,
        error: str | None = None,
        started_cookie: Annotated[str | None, Cookie(alias=STARTED_COOKIE.name)] = None,
    ) -> RedirectResponse:
        """WorkOS sends the visitor back here. It always leads on to the start page."""
        sign_in = deps.sign_in
        if sign_in is None:
            set_attributes({"sign_in.outcome": "failed"})
            return RedirectResponse("/?sign-in=failed", status.HTTP_302_FOUND)

        result = CompleteSignIn(partial(exchange_code, sign_in))(
            Callback(state, code, error), StartedSignIn.from_cookie(started_cookie)
        )
        if isinstance(result, Err):
            set_attributes({"sign_in.outcome": result.error})
            response = RedirectResponse("/?sign-in=failed", status.HTTP_302_FOUND)
        else:
            session = result.value
            sign_in.sessions.remember(session)
            set_attributes({"sign_in.outcome": "signed_in", "user.id": session.user_id})
            response = RedirectResponse("/?sign-in=done", status.HTTP_302_FOUND)
            SESSION_COOKIE.set(response, session.seal(sign_in.cookie_key))
        STARTED_COOKIE.delete(response)
        return response

    return router
