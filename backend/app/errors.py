"""Domain exceptions and unified FastAPI error envelope handlers."""
import logging
from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from .logging_config import request_id_var

logger = logging.getLogger(__name__)


class AppError(Exception):
    def __init__(self, code: str, message: str, status_code: int = 400) -> None:
        super().__init__(message)
        self.code = code
        self.message = message
        self.status_code = status_code


class NotConfiguredError(AppError):
    def __init__(self, code: str, message: str) -> None:
        super().__init__(code=code, message=message, status_code=501)


class UnsupportedLanguageError(AppError):
    def __init__(self, code: str, message: str) -> None:
        super().__init__(code=code, message=message, status_code=422)


class ValidationError(AppError):
    def __init__(self, code: str, message: str) -> None:
        super().__init__(code=code, message=message, status_code=422)


class NotFoundError(AppError):
    def __init__(self, code: str, message: str) -> None:
        super().__init__(code=code, message=message, status_code=404)


class PayloadTooLargeError(AppError):
    def __init__(self, code: str, message: str) -> None:
        super().__init__(code=code, message=message, status_code=413)


class RateLimitError(AppError):
    def __init__(
        self,
        code: str = "rate_limited",
        message: str = "The translation service is busy right now. Please wait a moment and try again.",
    ) -> None:
        super().__init__(code=code, message=message, status_code=429)


class UpstreamProviderError(AppError):
    def __init__(self, code: str, message: str, status_code: int = 502) -> None:
        super().__init__(code=code, message=message, status_code=status_code)


class ProviderTimeoutError(UpstreamProviderError):
    def __init__(self, code: str = "provider_timeout", message: str = "The AI service took too long to respond. Please try again.") -> None:
        super().__init__(code=code, message=message, status_code=504)


def error_response(code: str, message: str, status_code: int) -> JSONResponse:
    req_id = request_id_var.get("-")
    return JSONResponse(
        status_code=status_code,
        content={"error": {"code": code, "message": message, "request_id": req_id}},
        headers={"X-Request-ID": req_id} if req_id != "-" else None,
    )


def register_exception_handlers(app: FastAPI) -> None:
    @app.exception_handler(AppError)
    async def _handle_app_error(_: Request, exc: AppError) -> JSONResponse:
        return error_response(exc.code, exc.message, exc.status_code)

    @app.exception_handler(HTTPException)
    async def _handle_http_error(_: Request, exc: HTTPException) -> JSONResponse:
        message = str(exc.detail) if exc.detail else "Request failed."
        return error_response(f"http_{exc.status_code}", message, exc.status_code)

    @app.exception_handler(RequestValidationError)
    async def _handle_validation_error(_: Request, exc: RequestValidationError) -> JSONResponse:
        first = exc.errors()[0] if exc.errors() else None
        if first:
            loc = ".".join(str(p) for p in first.get("loc", []) if p != "body")
            msg = first.get("msg", "Invalid request input.")
            detail = f"{loc}: {msg}" if loc else msg
        else:
            detail = "Invalid request input."
        return error_response("validation_error", detail, 422)

    @app.exception_handler(Exception)
    async def _handle_unexpected(_: Request, exc: Exception) -> JSONResponse:
        logger.exception("Unhandled server error: %s", type(exc).__name__)
        return error_response("internal_error", "Something went wrong on the server.", 500)
