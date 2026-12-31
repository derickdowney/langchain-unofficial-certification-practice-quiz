from functools import partial
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Response, status

from features.save_attempt.db import (
    add_questions,
    load_question_ids,
    lock_or_add,
    measure_account,
)
from features.save_attempt.handler import Refusal, SaveAttempt, SentQuiz
from shared.attempts import SavedAnswers, save_answers
from shared.deps import AppDeps
from shared.result import Err
from shared.session import UserSession, make_require_user
from shared.telemetry import set_attributes

REFUSALS: dict[Refusal, tuple[int, str]] = {
    "other_questions": (
        status.HTTP_409_CONFLICT,
        "The account has this quiz with other questions",
    ),
    "unknown_question": (
        status.HTTP_422_UNPROCESSABLE_CONTENT,
        "There is no such question, or it never had this revision",
    ),
    # The page tells it from every other answer by this status (`account/send.ts`).
    "account_full": (
        status.HTTP_413_CONTENT_TOO_LARGE,
        "The account has no room for this quiz",
    ),
}


def make_router(deps: AppDeps) -> APIRouter:
    router = APIRouter()
    require_user = make_require_user(deps.sign_in)

    @router.post("/attempts")
    def save_attempt(
        quiz: SentQuiz, response: Response, user: Annotated[UserSession, Depends(require_user)]
    ) -> SavedAnswers:
        """Save a whole quiz, finished or not. Sending it again only adds what is new."""
        set_attributes({"quiz.id": str(quiz.id)})
        with deps.session_factory() as session:
            result = SaveAttempt(
                lock_or_add=partial(lock_or_add, session, user.user_id),
                load_question_ids=partial(load_question_ids, session),
                measure_account=partial(measure_account, session, user.user_id),
                add_questions=partial(add_questions, session),
                save_answers=partial(save_answers, session),
            )(quiz)
            if isinstance(result, Err):
                # An exception doesn't take the response's headers along, such as a new cookie.
                raise HTTPException(*REFUSALS[result.error], headers=dict(response.headers))
            session.commit()
        return result.value

    return router
