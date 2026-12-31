from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, status

from features.delete_unfinished_quiz.db import delete_quiz_if_unfinished
from shared.deps import AppDeps
from shared.session import UserSession, make_require_user


def make_router(deps: AppDeps) -> APIRouter:
    router = APIRouter()
    require_user = make_require_user(deps.sign_in)

    @router.delete("/attempts/{quiz_id}", status_code=status.HTTP_204_NO_CONTENT)
    def delete_unfinished_quiz(
        quiz_id: UUID,
        user: Annotated[UserSession, Depends(require_user)],
        if_unanswered: bool = False,
    ) -> None:
        """Delete a quiz that has open questions.

        It answers the same if there is none: the quiz may be gone already, or another device has
        finished it in the meantime. Then it belongs to the history, and stays.

        `if_unanswered` is for a page that knows of no answer, so it couldn't tell the visitor what
        there is to lose. If another device has given one, the quiz stays.
        """
        with deps.session_factory.begin() as session:
            delete_quiz_if_unfinished(session, user.user_id, quiz_id, if_unanswered=if_unanswered)

    return router
