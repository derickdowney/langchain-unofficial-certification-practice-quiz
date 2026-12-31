from typing import Annotated, Any
from uuid import UUID

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field

from features.list_attempts.db import load_attempts
from shared.attempts import BrowserTime
from shared.deps import AppDeps
from shared.session import UserSession, make_require_user
from shared.telemetry import set_attributes


class AnswerResponse(BaseModel):
    question_id: str
    revision_id: int
    # Old quizzes have none. Then it's left out, because the browser can't read a null here.
    choice_order: Annotated[list[int] | None, Field(exclude_if=lambda order: order is None)]
    selected: list[int] | None
    correct: bool | None


class AttemptResponse(BaseModel):
    """The attempt format in plan/spec/history.md: as it was sent, but graded by the server."""

    id: UUID
    mode: str
    settings: dict[str, Any] | None
    bank_version: str
    started_at: BrowserTime
    finished_at: BrowserTime | None
    answers: list[AnswerResponse]


class AttemptsResponse(BaseModel):
    attempts: list[AttemptResponse]


def make_router(deps: AppDeps) -> APIRouter:
    router = APIRouter()
    require_user = make_require_user(deps.sign_in)

    @router.get("/attempts")
    def list_attempts(user: Annotated[UserSession, Depends(require_user)]) -> AttemptsResponse:
        """Every quiz in the account, finished or not, with its answers."""
        with deps.session_factory() as session:
            attempts = load_attempts(session, user.user_id)
        set_attributes({"attempts.count": len(attempts)})
        return AttemptsResponse.model_validate({"attempts": attempts})

    return router
