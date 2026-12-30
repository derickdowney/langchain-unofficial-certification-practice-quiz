from fastapi import APIRouter, status
from fastapi.responses import RedirectResponse

from shared.deps import AppDeps
from shared.session import STARTED_COOKIE, StartedSignIn


def make_router(deps: AppDeps) -> APIRouter:
    router = APIRouter()

    @router.get("/sign-in", status_code=status.HTTP_302_FOUND, response_class=RedirectResponse)
    def sign_in() -> RedirectResponse:
        """Send the visitor to WorkOS's page. They come back to /api/sign-in/callback."""
        if deps.sign_in is None:
            return RedirectResponse("/?sign-in=failed", status.HTTP_302_FOUND)
        # This asks WorkOS nothing. It only puts the address together.
        start = deps.sign_in.workos().user_management.get_authorization_url_with_pkce(
            provider="authkit", redirect_uri=deps.sign_in.redirect_uri
        )
        response = RedirectResponse(start["url"], status.HTTP_302_FOUND)
        started = StartedSignIn(state=start["state"], code_verifier=start["code_verifier"])
        STARTED_COOKIE.set(response, started.to_cookie())
        return response

    return router
