"""Standard API response wrapper used by every endpoint."""

from __future__ import annotations

from typing import Any


def success_response(
    message: str,
    data: Any = None,
    status_code: int = 200,
) -> dict[str, Any]:
    """Return the standard success envelope."""
    return {
        "success": True,
        "message": message,
        "data": data,
        "error": None,
    }


def error_response(
    message: str,
    error_code: str,
    detail: str | None = None,
) -> dict[str, Any]:
    """Return the standard error envelope."""
    return {
        "success": False,
        "message": message,
        "data": None,
        "error": {
            "code": error_code,
            "detail": detail or message,
        },
    }
