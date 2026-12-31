"""App settings, read from the environment and `backend/.env`.

This is the only module that reads settings. Everything else gets values passed in.
Real environment variables override `.env`, and a missing `.env` is fine: CI and
production have none. In production, `PARAMETER_STORE_PATH` is set, and the secrets come
from AWS Systems Manager Parameter Store instead.
"""

import os
from pathlib import Path
from typing import Literal, Self

from cryptography.fernet import Fernet
from pydantic import model_validator
from pydantic_settings import (
    BaseSettings,
    InitSettingsSource,
    PydanticBaseSettingsSource,
    SettingsConfigDict,
)

BACKEND_DIR = Path(__file__).resolve().parent.parent
ENV_FILE = BACKEND_DIR / ".env"


def read_parameters(path: str) -> dict[str, str]:
    """Read every parameter directly under `path`, e.g. `<path>/DATABASE_URL` as `database_url`."""
    # Imported here because it is slow to load, and only production needs it.
    import boto3

    pages = (
        boto3.client("ssm")
        .get_paginator("get_parameters_by_path")
        .paginate(Path=path, WithDecryption=True)
    )
    return {
        parameter["Name"].rpartition("/")[2].lower(): parameter["Value"]
        for page in pages
        for parameter in page["Parameters"]
    }


class Settings(BaseSettings):
    # extra="ignore": later tasks add lines to .env before code reads them.
    # hide_input_in_errors: a failed check would otherwise print every value, keys included.
    model_config = SettingsConfigDict(env_file=ENV_FILE, extra="ignore", hide_input_in_errors=True)

    app_env: Literal["development", "test", "production"] = "development"
    app_version: str = "dev"
    database_url: str
    test_database_url: str | None = None
    content_dir: Path = BACKEND_DIR.parent / "content"
    # The built frontend. Set only in the production image: in development, Vite serves it.
    frontend_dir: Path | None = None
    # The question bank, as the command `get-question-bank` prints it. Also set only there, and for
    # the end-to-end tests.
    bank_file: Path | None = None
    # Telemetry is sent only when the endpoint is set. These aren't copied into os.environ,
    # so bootstrap passes them to the exporter.
    otel_exporter_otlp_endpoint: str | None = None
    otel_exporter_otlp_headers: str | None = None
    otel_service_name: str = "langchain-quiz-api"
    # Breaks API routes on purpose, to practice handling an incident. It's a list such as
    # "/api/question-bank=slow:5,/api/health=error" (see shared/fault_injection.py).
    fault_injection: str = ""
    # Signing in with WorkOS: all four, or none, and then it's off. An empty one counts as none.
    workos_api_key: str | None = None
    workos_client_id: str | None = None
    # A Fernet key, which seals the session's cookie. A new one signs everybody out.
    workos_cookie_password: str | None = None
    workos_redirect_uri: str | None = None
    # Only for the emulator (`make dev-workos`). Without it, the SDK talks to the real WorkOS.
    workos_base_url: str | None = None

    @model_validator(mode="after")
    def check_sign_in(self) -> Self:
        """With only some of these, the app doesn't start, so a deploy leaves the old one live."""
        values = {
            "WORKOS_API_KEY": self.workos_api_key,
            "WORKOS_CLIENT_ID": self.workos_client_id,
            "WORKOS_COOKIE_PASSWORD": self.workos_cookie_password,
            "WORKOS_REDIRECT_URI": self.workos_redirect_uri,
        }
        missing = [name for name, value in values.items() if not value]
        if 0 < len(missing) < len(values):
            raise ValueError(f"sign-in needs all four or none. Missing: {', '.join(missing)}")
        if self.workos_cookie_password:
            try:
                Fernet(self.workos_cookie_password)
            except ValueError:
                raise ValueError(
                    "WORKOS_COOKIE_PASSWORD must be 32 random bytes in URL-safe base64"
                ) from None
        return self

    @classmethod
    def settings_customise_sources(
        cls,
        settings_cls: type[BaseSettings],
        init_settings: PydanticBaseSettingsSource,
        env_settings: PydanticBaseSettingsSource,
        dotenv_settings: PydanticBaseSettingsSource,
        file_secret_settings: PydanticBaseSettingsSource,
    ) -> tuple[PydanticBaseSettingsSource, ...]:
        """Earlier sources win. If reading Parameter Store fails, the app must not start."""
        path = os.environ.get("PARAMETER_STORE_PATH")
        if not path:
            return init_settings, env_settings, dotenv_settings, file_secret_settings
        parameters = InitSettingsSource(settings_cls, init_kwargs=dict(read_parameters(path)))
        return init_settings, env_settings, parameters
