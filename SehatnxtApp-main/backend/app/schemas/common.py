"""Common Pydantic schemas — shared base models."""

from __future__ import annotations

from typing import Any
from pydantic import BaseModel


class APIResponse(BaseModel):
    """Standard API response envelope."""
    success: bool
    message: str
    data: Any = None
    error: dict[str, str] | None = None
