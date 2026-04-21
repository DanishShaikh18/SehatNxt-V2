"""WebSocket connection manager — room-based broadcasting."""

from __future__ import annotations

import json
from typing import Any

from fastapi import WebSocket


class ConnectionManager:
    """Manages WebSocket connections organized by room (doctor_id:date)."""

    def __init__(self):
        # room_key -> set of WebSocket connections
        self._rooms: dict[str, set[WebSocket]] = {}

    async def connect(self, websocket: WebSocket, room: str) -> None:
        await websocket.accept()
        if room not in self._rooms:
            self._rooms[room] = set()
        self._rooms[room].add(websocket)

    def disconnect(self, websocket: WebSocket, room: str) -> None:
        if room in self._rooms:
            self._rooms[room].discard(websocket)
            if not self._rooms[room]:
                del self._rooms[room]

    async def broadcast_to_room(self, room: str, message: dict[str, Any]) -> None:
        """Send a JSON message to all connections in a room."""
        if room not in self._rooms:
            return

        payload = json.dumps(message, default=str)
        dead_connections = set()

        for ws in self._rooms[room]:
            try:
                await ws.send_text(payload)
            except Exception:
                dead_connections.add(ws)

        # Clean up dead connections
        for ws in dead_connections:
            self._rooms[room].discard(ws)

    def get_room_count(self, room: str) -> int:
        return len(self._rooms.get(room, set()))


# Singleton
manager = ConnectionManager()
