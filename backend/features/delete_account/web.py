from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Response, status

from features.delete_account.db import delete_quizzes
from shared.deps import AppDeps
from shared.session import SESSION_COOKIE, SignInDeps, UserSession, make_require_user


def delete_user(sign_in: SignInDeps, user_id: str) -> bool:
    """Delete the user at WorkOS, which ends their sessions on every device. Give if that worked."""
    workos = sign_in.workos()
    # Imported here, because the SDK is slow to load. The line above has just done it.
    from workos import NotFoundError, WorkOSError

    try:
        workos.user_management.delete_user(user_id)
    except NotFoundError as error:
        # Then an earlier try has done it, but its answer got lost. Any other 404 is a failure.
        return error.code == "entity_not_found"
    except WorkOSError:
        return False
    return True


def make_router(deps: AppDeps) -> APIRouter:
    router = APIRouter()
    sign_in = deps.sign_in
    require_user = make_require_user(sign_in)

    @router.delete("/me", status_code=status.HTTP_204_NO_CONTENT)
    def delete_account(
        user: Annotated[UserSession, Depends(require_user)], response: Response
    ) -> None:
        """Delete everything of this user: their quizzes here, and then the user at WorkOS.

        In this order, because without the user nobody could delete the quizzes any more. If the
        second step fails, the visitor is still signed in and can try again: both can run twice.
        """
        assert sign_in is not None  # Without it, there would be no user.
        with deps.session_factory.begin() as session:
            delete_quizzes(session, user.user_id)
        if not delete_user(sign_in, user.user_id):
            raise HTTPException(
                status.HTTP_503_SERVICE_UNAVAILABLE,
                "Can't delete the user at WorkOS right now",
                headers=dict(response.headers),
            )
        sign_in.sessions.forget_user(user.user_id)
        del response.headers["set-cookie"]  # `require_user` may have renewed it just now.
        SESSION_COOKIE.delete(response)

    return router
