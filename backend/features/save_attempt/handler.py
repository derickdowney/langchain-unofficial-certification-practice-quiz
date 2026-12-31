"""Save a whole quiz to the account: a new one, or what is new in one that it already has."""

from collections.abc import Callable, Mapping
from dataclasses import dataclass
from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID

from pydantic import BaseModel, Field, field_validator

from shared.attempts import MAX_QUESTIONS, ChoiceIds, Id, SavedAnswers, SavedQuiz, Time
from shared.result import Err, Ok, Result

type Refusal = Literal["other_questions", "unknown_question", "account_full"]

# What an account can hold, so that nobody fills the database with a single one. A visitor gets
# there with 2,000 quizzes of 50 questions. Their list is then 1.5 MB once it's compressed, and
# Lambda sends at most 6 MB at once. The settings of a real quiz take a few hundred bytes, but a
# request can hold 2 MB of them.
MAX_ACCOUNT_QUESTIONS = 100_000
MAX_ACCOUNT_SETTINGS = 10_000_000  # bytes

# Postgres can't store the character 0.
Name = Annotated[str, Field(max_length=200, pattern=r"^[^\x00]*$")]
TopicPath = Annotated[list[Name], Field(max_length=20)]


class SentSettings(BaseModel):
    """What the visitor chose. Old quizzes have no `tags` and no `only`."""

    topics: Annotated[list[TopicPath], Field(max_length=500)]
    tags: Annotated[list[Name], Field(max_length=500)] = []
    only: Literal["missed"] | None = None
    order: Literal["shuffled", "by_topic"]
    # The page has no upper limit, and JavaScript writes a very big number as 1e+23.
    length: Annotated[int | float, Field(ge=1, allow_inf_nan=False)] | None


class SentAnswer(BaseModel):
    """A question of the quiz. The browser's own `correct` isn't read: the server grades again."""

    question_id: Name
    revision_id: Id
    choice_order: ChoiceIds | None = None  # old quizzes have none
    selected: ChoiceIds | None  # None as long as it's open


class SentQuiz(BaseModel):
    """The attempt format in plan/spec/history.md, as the browser sends it."""

    id: UUID
    mode: Literal["practice", "exam"]
    settings: SentSettings | None  # None in old exams
    bank_version: Name
    started_at: Time
    finished_at: Time | None
    answers: Annotated[list[SentAnswer], Field(min_length=1, max_length=MAX_QUESTIONS)]

    @field_validator("answers")
    @classmethod
    def open_questions_come_last(cls, answers: list[SentAnswer]) -> list[SentAnswer]:
        is_open = [answer.selected is None for answer in answers]
        if is_open != sorted(is_open):
            raise ValueError("A question with an answer comes after one without")
        return answers

    def answers_so_far(self) -> list[list[int]]:
        return [answer.selected for answer in self.answers if answer.selected is not None]


@dataclass(frozen=True)
class AccountSize:
    """What all quizzes of an account take in the database."""

    questions: int  # with an answer or without
    settings: int  # in bytes


class SaveAttempt:
    def __init__(
        self,
        lock_or_add: Callable[[SentQuiz], SavedQuiz],
        load_question_ids: Callable[[list[int]], Mapping[int, str]],
        measure_account: Callable[[], AccountSize],
        add_questions: Callable[[SavedQuiz, list[SentAnswer]], SavedQuiz],
        save_answers: Callable[[SavedQuiz, list[list[int]], datetime | None], SavedAnswers],
    ) -> None:
        self._lock_or_add = lock_or_add
        self._load_question_ids = load_question_ids
        self._measure_account = measure_account
        self._add_questions = add_questions
        self._save_answers = save_answers

    def __call__(self, sent: SentQuiz) -> Result[SavedAnswers, Refusal]:
        """After an `Err`, nothing may be committed."""
        quiz = self._lock_or_add(sent)
        revision_ids = [answer.revision_id for answer in sent.answers]
        if not quiz.questions:
            question_ids = self._load_question_ids(revision_ids)
            if any(question_ids.get(a.revision_id) != a.question_id for a in sent.answers):
                return Err("unknown_question")
            if not self._has_room_for(sent):
                return Err("account_full")
            quiz = self._add_questions(quiz, sent.answers)
        elif [question.revision_id for question in quiz.questions] != revision_ids:
            return Err("other_questions")
        return Ok(self._save_answers(quiz, sent.answers_so_far(), sent.finished_at))

    def _has_room_for(self, new: SentQuiz) -> bool:
        """Without a lock, a few requests at the same moment can go past the limit together.

        That's harmless, because it works only once. A lock would let a script keep every server
        waiting.
        """
        size = self._measure_account()
        return (
            size.questions + len(new.answers) <= MAX_ACCOUNT_QUESTIONS
            and size.settings <= MAX_ACCOUNT_SETTINGS
        )
