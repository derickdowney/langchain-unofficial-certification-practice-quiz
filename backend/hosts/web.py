"""The web host: creates the FastAPI app and registers each slice, one line each."""

from collections.abc import Mapping
from pathlib import Path

from fastapi import FastAPI
from starlette.datastructures import MutableHeaders
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from features.clear_attempts import web as clear_attempts_web
from features.complete_sign_in import web as complete_sign_in_web
from features.delete_account import web as delete_account_web
from features.delete_unfinished_quiz import web as delete_unfinished_quiz_web
from features.get_current_user import web as get_current_user_web
from features.get_health import web as get_health_web
from features.get_question_bank import web as get_question_bank_web
from features.get_question_revisions import web as get_question_revisions_web
from features.list_attempts import web as list_attempts_web
from features.save_attempt import web as save_attempt_web
from features.sign_in import web as sign_in_web
from features.sign_out import web as sign_out_web
from features.submit_answers import web as submit_answers_web
from shared.deps import AppDeps
from shared.fault_injection import Fault, inject_faults


class FrontendCacheControl:
    """Adds `Cache-Control` to the frontend's files, because `app.frontend` sends none.

    Browsers would otherwise guess how long to keep index.html. After a deploy, an old copy
    could ask for JavaScript files that no longer exist.
    """

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        # API responses set their own header, or none.
        if scope["type"] != "http" or scope["path"].startswith("/api/"):
            await self.app(scope, receive, send)
            return

        async def send_with_header(message: Message) -> None:
            if message["type"] == "http.response.start":
                # Vite puts a hash of the content in the names under /assets/, so a file
                # never changes. A 404 must not be kept: the file may exist after a deploy.
                unchanging = scope["path"].startswith("/assets/") and message["status"] in (
                    200,
                    304,
                )
                MutableHeaders(scope=message)["Cache-Control"] = (
                    "public, max-age=31536000, immutable" if unchanging else "no-cache"
                )
            await send(message)

        await self.app(scope, receive, send_with_header)


def create_app(
    deps: AppDeps, frontend_dir: Path | None = None, faults: Mapping[str, Fault] | None = None
) -> FastAPI:
    """`frontend_dir` is the built frontend. Without it, the app serves only the API.

    `faults` breaks routes on purpose, by their path. Without any, requests don't even pass
    through the code that does it.
    """
    app = FastAPI(
        title="Unofficial LangChain Certification Practice Quiz", version=deps.app_version
    )
    app.include_router(get_health_web.make_router(deps), prefix="/api")
    app.include_router(get_question_bank_web.make_router(deps), prefix="/api")
    app.include_router(sign_in_web.make_router(deps), prefix="/api")
    app.include_router(complete_sign_in_web.make_router(deps), prefix="/api")
    app.include_router(get_current_user_web.make_router(deps), prefix="/api")
    app.include_router(sign_out_web.make_router(deps), prefix="/api")
    app.include_router(delete_account_web.make_router(deps), prefix="/api")
    app.include_router(save_attempt_web.make_router(deps), prefix="/api")
    app.include_router(submit_answers_web.make_router(deps), prefix="/api")
    app.include_router(list_attempts_web.make_router(deps), prefix="/api")
    app.include_router(clear_attempts_web.make_router(deps), prefix="/api")
    app.include_router(delete_unfinished_quiz_web.make_router(deps), prefix="/api")
    app.include_router(get_question_revisions_web.make_router(deps), prefix="/api")
    if frontend_dir is not None:
        app.frontend("/", directory=frontend_dir, fallback="index.html")
        app.add_middleware(FrontendCacheControl)
    if faults:
        inject_faults(app, faults)
    return app
