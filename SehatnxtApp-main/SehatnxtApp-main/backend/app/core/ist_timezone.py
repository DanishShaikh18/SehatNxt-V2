"""IST (India) for slot/booking wall-clock logic.

Prefer IANA data via ``tzdata`` (``ZoneInfo('Asia/Kolkata')``). On Windows without the
``tzdata`` package, fall back to fixed UTC+5:30 (India has no DST).
"""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

try:
    from zoneinfo import ZoneInfo

    IST = ZoneInfo("Asia/Kolkata")
except Exception:  # pragma: no cover - missing tzdata / IANA data
    IST = timezone(timedelta(hours=5, minutes=30))


def now_ist() -> datetime:
    return datetime.now(IST)
