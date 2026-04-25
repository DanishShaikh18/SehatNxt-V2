"""WebSocket endpoint for real-time queue updates."""

from __future__ import annotations

import asyncio
import json
from datetime import date as date_cls
from uuid import UUID

from fastapi import APIRouter, WebSocket, WebSocketDisconnect

from app.core.database import async_session_factory, get_redis
from app.core.dependencies import get_user_from_access_token_string
from app.core.exceptions import InsufficientPermissionsError, LiveQueueAccessDeniedError
from app.services import queue_service
from app.websockets.manager import manager

router = APIRouter()

_WS_CLOSE_AUTH = 1008  # policy violation — missing/invalid token
_WS_CLOSE_BAD_REQUEST = 1003


@router.websocket("/ws/queue/{doctor_id}/{date}")
async def queue_websocket(websocket: WebSocket, doctor_id: str, date: str):
    """
    WebSocket endpoint for queue updates.

    Requires ``?token=<JWT access token>`` (same as ``Authorization: Bearer``).

    On connect: sends current queue snapshot from Redis.
    While connected: relays real-time updates via Redis pub/sub.
    """
    token = websocket.query_params.get("token")
    if not token or not token.strip():
        await websocket.close(code=_WS_CLOSE_AUTH, reason="Authentication required.")
        return

    try:
        doc_uuid = UUID(doctor_id)
    except ValueError:
        await websocket.close(code=_WS_CLOSE_BAD_REQUEST, reason="Invalid doctor_id.")
        return

    try:
        queue_date = date_cls.fromisoformat(date)
    except ValueError:
        await websocket.close(code=_WS_CLOSE_BAD_REQUEST, reason="Invalid date.")
        return

    async with async_session_factory() as db:
        user = await get_user_from_access_token_string(db, token)
        if user is None:
            await websocket.close(code=_WS_CLOSE_AUTH, reason="Invalid or expired token.")
            return
        try:
            await queue_service.assert_may_view_live_queue(db, user, doc_uuid, queue_date)
        except LiveQueueAccessDeniedError:
            await websocket.close(
                code=_WS_CLOSE_AUTH,
                reason="Active booking required to view live queue.",
            )
            return
        except InsufficientPermissionsError:
            await websocket.close(code=_WS_CLOSE_AUTH, reason="Access denied.")
            return

    room = f"{doctor_id}:{date}"
    await manager.connect(websocket, room)

    try:
        # Send initial snapshot from Redis
        redis = await get_redis()
        snapshot_key = f"queue:{doctor_id}:{date}"
        snapshot = await redis.get(snapshot_key)
        if snapshot:
            await websocket.send_text(json.dumps({
                "event": "snapshot",
                "data": json.loads(snapshot),
            }))
        else:
            await websocket.send_text(json.dumps({
                "event": "snapshot",
                "data": [],
            }))

        # Subscribe to updates via Redis pub/sub
        pubsub = redis.pubsub()
        channel = f"queue_updates:{doctor_id}:{date}"
        await pubsub.subscribe(channel)

        # Listen for both Redis pub/sub messages and WebSocket messages
        async def listen_redis():
            """Forward Redis pub/sub messages to this WebSocket client."""
            try:
                async for message in pubsub.listen():
                    if message["type"] == "message":
                        await websocket.send_text(message["data"])
            except Exception:
                pass

        redis_task = asyncio.create_task(listen_redis())

        try:
            # Keep the WebSocket alive — listen for client pings/messages
            while True:
                await websocket.receive_text()
        except WebSocketDisconnect:
            pass
        finally:
            redis_task.cancel()
            await pubsub.unsubscribe(channel)
            await pubsub.aclose()

    except WebSocketDisconnect:
        pass
    finally:
        manager.disconnect(websocket, room)
