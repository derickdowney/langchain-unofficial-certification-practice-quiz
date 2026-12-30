"""Dependencies that the hosts pass to every slice's adapters."""

from dataclasses import dataclass
from pathlib import Path

from sqlalchemy.orm import Session, sessionmaker

from shared.session import SignInDeps


@dataclass(frozen=True)
class AppDeps:
    session_factory: sessionmaker[Session]
    app_env: str
    app_version: str
    content_dir: Path
    # None means that sign-in is off. Everything else works without it.
    sign_in: SignInDeps | None = None
