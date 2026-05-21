"""Daily.co video room helper — creates rooms via the REST API."""

import httpx

from app.core.config import get_settings


async def create_daily_room(room_name: str) -> dict:
    """POST to Daily.co /v1/rooms and return ``{"url": ..., "name": ...}``."""
    settings = get_settings()
    api_key = settings.DAILY_API_KEY
    if not api_key:
        raise RuntimeError("DAILY_API_KEY is not set in the environment.")

    async with httpx.AsyncClient() as client:
        resp = await client.post(
            "https://api.daily.co/v1/rooms",
            headers={
                "Content-Type": "application/json",
                "Authorization": f"Bearer {api_key}",
            },
            json={
                "name": room_name,
                "properties": {
                    "enable_chat": True,
                    "start_video_off": False,
                    "start_audio_off": False,
                },
            },
            timeout=15.0,
        )

    if resp.status_code >= 400:
        raise RuntimeError(f"Daily.co API error: {resp.status_code} — {resp.text}")

    data = resp.json()
    return {"url": data["url"], "name": data["name"]}
