from typing import Annotated
from urllib.parse import urljoin

from fastapi import APIRouter, Cookie, Response
from pydantic import BaseModel

from shared.deps import AppDeps
from shared.session import SESSION_COOKIE, UserSession
from shared.telemetry import set_attributes


class SignOutResponse(BaseModel):
    # Where the page has to go next.
    url: str


def make_router(deps: AppDeps) -> APIRouter:
    router = APIRouter()

    @router.post("/sign-out")
    def sign_out(
        response: Response,
        cookie: Annotated[str | None, Cookie(alias=SESSION_COOKIE.name)] = None,
    ) -> SignOutResponse:
        """End the session here, and send the page to WorkOS to end it there too.

        It asks WorkOS nothing, so it also works while WorkOS is down.
        """
        start_page = SignOutResponse(url="/")
        if cookie is None:
            # Nothing is deleted then. Browsers leave the cookie out if another website sends this
            # request, and that website could sign visitors out otherwise.
            return start_page
        SESSION_COOKIE.delete(response)
        session = UserSession.unseal(cookie, deps.sign_in.cookie_key) if deps.sign_in else None
        if deps.sign_in is None or session is None:
            return start_page

        deps.sign_in.sessions.forget(session)
        set_attributes({"user.id": session.user_id})
        # WorkOS accepts only the address that is registered there: the start page, with its slash.
        url = deps.sign_in.workos().user_management.get_logout_url(
            session_id=session.session_id, return_to=urljoin(deps.sign_in.redirect_uri, "/")
        )
        return SignOutResponse(url=url)

    return router
