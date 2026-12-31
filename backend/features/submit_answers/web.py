from functools import partial
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response, status
from pydantic import BaseModel, Field

from features.submit_answers.db import lock_quiz
from features.submit_answers.handler import Refusal, SubmitAnswers
from shared.attempts import MAX_QUESTIONS, ChoiceIds, SavedAnswers, Time, save_answers
from shared.deps import AppDeps
from shared.result import Err
from shared.session import UserSession, make_require_user
from shared.telemetry import set_attributes

REFUSALS: dict[Refusal, tuple[int, str]] = {
    "unknown_quiz": (status.HTTP_404_NOT_FOUND, "The account doesn't have this quiz"),
    "too_many_answers": (
        status.HTTP_422_UNPROCESSABLE_CONTENT,
        "The quiz has fewer questions than that",
    ),
}


class AnswersRequest(BaseModel):
    """All answers so far, so that one which got lost comes along with the next one."""

    answers: Annotated[list[ChoiceIds], Field(max_length=MAX_QUESTIONS)]
    finished_at: Time | None


def make_router(deps: AppDeps) -> APIRouter:
    router = APIRouter()
    require_user = make_require_user(deps.sign_in)

    @router.post("/attempts/{quiz_id}/answers")
    def submit_answers(
        quiz_id: UUID,
        body: AnswersRequest,
        response: Response,
        user: Annotated[UserSession, Depends(require_user)],
    ) -> SavedAnswers:
        """Save the answers that are new, and give back all that the account has."""
        set_attributes({"quiz.id": str(quiz_id)})
        with deps.session_factory() as session:
            result = SubmitAnswers(
                lock_quiz=partial(lock_quiz, session, user.user_id, quiz_id),
                save_answers=partial(save_answers, session),
            )(body.answers, body.finished_at)
            if isinstance(result, Err):
                # An exception doesn't take the response's headers along, such as a new cookie.
                raise HTTPException(*REFUSALS[result.error], headers=dict(response.headers))
            session.commit()
        return result.value

    return router
