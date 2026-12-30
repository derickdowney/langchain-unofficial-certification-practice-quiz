from typing import Annotated

from fastapi import APIRouter, Depends
from pydantic import BaseModel

from shared.deps import AppDeps
from shared.session import UserSession, make_optional_user


class UserResponse(BaseModel):
    id: str
    email: str


class CurrentUserResponse(BaseModel):
    user: UserResponse | None


def make_router(deps: AppDeps) -> APIRouter:
    router = APIRouter()
    optional_user = make_optional_user(deps.sign_in)

    @router.get("/me")
    def get_current_user(
        user: Annotated[UserSession | None, Depends(optional_user)],
    ) -> CurrentUserResponse:
        """It doesn't use the database, so that opening a page doesn't wake it up."""
        if user is None:
            return CurrentUserResponse(user=None)
        return CurrentUserResponse(user=UserResponse(id=user.user_id, email=user.email))

    return router
