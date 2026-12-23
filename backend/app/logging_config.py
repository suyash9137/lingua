"""Structured logging setup with request ID correlation and safe verbosity."""
from contextvars import ContextVar
import logging

request_id_var: ContextVar[str] = ContextVar("request_id", default="-")


class RequestIdFilter(logging.Filter):
    def filter(self, record: logging.LogRecord) -> bool:
        record.request_id = request_id_var.get("-")
        return True


def configure_logging(level: str = "INFO", *, quiet_third_party: bool = False) -> None:
    root = logging.getLogger()
    log_level = getattr(logging, level.upper(), logging.INFO)
    root.setLevel(log_level)

    if quiet_third_party:
        for noisy in ("httpx", "httpx2", "httpcore", "httpcore2", "google_genai"):
            logging.getLogger(noisy).setLevel(logging.WARNING)

    if any(isinstance(f, RequestIdFilter) for f in root.filters):
        return

    handler = logging.StreamHandler()
    handler.addFilter(RequestIdFilter())
    handler.setFormatter(
        logging.Formatter(
            "%(asctime)s level=%(levelname)s logger=%(name)s request_id=%(request_id)s %(message)s",
            datefmt="%Y-%m-%dT%H:%M:%SZ",
        )
    )
    root.handlers.clear()
    root.addHandler(handler)
    root.addFilter(RequestIdFilter())
