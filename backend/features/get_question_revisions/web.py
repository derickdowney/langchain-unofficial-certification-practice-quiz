from collections.abc import Collection
from typing import Annotated

from fastapi import APIRouter, Query, Response
from pydantic import BaseModel

from features.get_question_revisions.db import load_revisions
from features.get_question_revisions.handler import GetQuestionRevisions
from shared.attempts import Id
from shared.deps import AppDeps


class ChoiceResponse(BaseModel):
    id: int
    text: str
    correct: bool


class QuestionResponse(BaseModel):
    """The same as a question in `GET /api/question-bank`. A test compares the two."""

    id: str
    revision_id: int
    type: str
    section: str
    topic: list[str]
    prompt: str
    choices: list[ChoiceResponse]
    explanation: str | None
    sources: list[str]
    tags: list[str]


class QuestionRevisionsResponse(BaseModel):
    questions: list[QuestionResponse]


def make_router(deps: AppDeps) -> APIRouter:
    router = APIRouter()

    def load(ids: Collection[int]) -> dict[int, QuestionResponse]:
        with deps.session_factory() as session:
            rows = load_revisions(session, ids)
        return {row["revision_id"]: QuestionResponse.model_validate(row) for row in rows}

    get_revisions = GetQuestionRevisions(load)

    @router.get("/question-revisions")
    def get_question_revisions(
        id: Annotated[list[Id], Query(max_length=100)], response: Response
    ) -> QuestionRevisionsResponse:
        """Questions as they once were, for the results of older quizzes. Unknown ones are left out.

        It needs no session, because every question is public.
        """
        questions = get_revisions(id)
        if len(questions) == len(set(id)):
            # A revision never changes. Only the tags can, and nothing reads those of an old quiz.
            # But one that is missing now may exist later.
            response.headers["Cache-Control"] = "public, max-age=31536000, immutable"
        return QuestionRevisionsResponse(questions=questions)

    return router
