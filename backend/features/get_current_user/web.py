import re
from typing import Annotated

from fastapi import APIRouter, Depends, Header, HTTPException, Response, status
from pydantic import BaseModel

from shared.deps import AppDeps
from shared.session import SignInDeps, UserSession, make_optional_user

# WorkOS's IDs look like this. It isn't asked about anything else.
USER_ID = re.compile("user_[0-9A-Za-z]{1,50}")


class UserResponse(BaseModel):
    id: str
    email: str


class CurrentUserResponse(BaseModel):
    user: UserResponse | None
    # Nobody is signed in, and the account that the page remembers was deleted.
    deleted: bool = False


def user_exists(sign_in: SignInDeps, user_id: str) -> bool | None:
    """Give None if WorkOS doesn't say."""
    workos = sign_in.workos()
    # Imported here, because the SDK is slow to load. The line above has just done it.
    from workos import NotFoundError, WorkOSError

    try:
        workos.user_management.get_user(user_id)
    except NotFoundError as error:
        # The browser deletes its copy of the account after a no, so any other 404 isn't enough.
        return False if error.code == "entity_not_found" else None
    except WorkOSError:
        return None
    return True


def make_router(deps: AppDeps) -> APIRouter:
    router = APIRouter()
    optional_user = make_optional_user(deps.sign_in)

    @router.get("/me", response_model_exclude_defaults=True)
    def get_current_user(
        user: Annotated[UserSession | None, Depends(optional_user)],
        response: Response,
        remembered: Annotated[str, Header(alias="X-User-Id")] = "",
    ) -> CurrentUserResponse:
        """It doesn't use the database, so that opening a page doesn't wake it up.

        The page says which account it remembers. If that session is over, it may have been deleted
        on another device, and then this one deletes its copy too (`plan/spec/sign-in.md`).
        """
        if user is not None:
            return CurrentUserResponse(user=UserResponse(id=user.user_id, email=user.email))
        if deps.sign_in is None or not USER_ID.fullmatch(remembered):
            return CurrentUserResponse(user=None)
        exists = user_exists(deps.sign_in, remembered)
        if exists is None:
            raise HTTPException(
                status.HTTP_503_SERVICE_UNAVAILABLE,
                "Can't check right now whether the account still exists",
                headers=dict(response.headers),
            )
        return CurrentUserResponse(user=None, deleted=not exists)

    return router
