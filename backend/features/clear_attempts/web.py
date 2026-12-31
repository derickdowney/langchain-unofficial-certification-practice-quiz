from typing import Annotated

from fastapi import APIRouter, Depends, status

from features.clear_attempts.db import delete_finished_quizzes
from shared.deps import AppDeps
from shared.session import UserSession, make_require_user


def make_router(deps: AppDeps) -> APIRouter:
    router = APIRouter()
    require_user = make_require_user(deps.sign_in)

    @router.delete("/attempts", status_code=status.HTTP_204_NO_CONTENT)
    def clear_attempts(user: Annotated[UserSession, Depends(require_user)]) -> None:
        """Delete every finished quiz in the account ("Clear history"). Unfinished ones stay."""
        with deps.session_factory.begin() as session:
            delete_finished_quizzes(session, user.user_id)

    return router
