"""FastAPI dependencies for authentication and role-based authorization."""

from __future__ import annotations

from typing import Callable
from uuid import UUID

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.database import get_db_with_retry as get_db
from app.core.exceptions import (
    InsufficientPermissionsError,
    InvalidCredentialsError,
    TokenBlacklistedError,
    TokenExpiredError,
)
from app.core.security import decode_token
from app.models.user import User

security_scheme = HTTPBearer()
optional_bearer = HTTPBearer(auto_error=False)


async def resolve_doctor_id_path(
    doctor_id: str,
    credentials: HTTPAuthorizationCredentials | None = Depends(optional_bearer),
) -> UUID:
    """Path param may be a UUID or the literal ``me`` (uses JWT ``sub`` — send Authorization)."""
    if doctor_id.strip().lower() == "me":
        if credentials is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Authentication required when doctor_id is 'me'.",
            )
        try:
            payload = decode_token(credentials.credentials)
        except JWTError:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token.")
        if payload.get("type") != "access":
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token.")
        sub = payload.get("sub")
        if not sub:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token.")
        try:
            return UUID(sub)
        except ValueError:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token subject.")
    try:
        return UUID(doctor_id)
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="doctor_id must be a valid UUID or the literal 'me' (with Bearer token).",
        )


async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(security_scheme),
    db: AsyncSession = Depends(get_db),
) -> User:
    """Validate the JWT access token and return the corresponding User."""
    token = credentials.credentials

    try:
        payload = decode_token(token)
    except JWTError:
        raise InvalidCredentialsError()

    if payload.get("type") != "access":
        raise InvalidCredentialsError()

    user_id_str: str | None = payload.get("sub")
    if user_id_str is None:
        raise InvalidCredentialsError()

    # FIX — convert string → UUID
    user_id = UUID(user_id_str)

    result = await db.execute(
        select(User)
        .options(selectinload(User.profile))
        .where(User.id == user_id)
    )
    user = result.scalar_one_or_none()

    if user is None:
        raise InvalidCredentialsError()

    return user


async def get_user_from_access_token_string(db: AsyncSession, token: str) -> User | None:
    """Load ``User`` from a raw Bearer JWT (WebSocket query param, etc.). Returns ``None`` if invalid."""
    if not token or not token.strip():
        return None
    try:
        payload = decode_token(token.strip())
    except JWTError:
        return None
    if payload.get("type") != "access":
        return None
    user_id_str: str | None = payload.get("sub")
    if not user_id_str:
        return None
    try:
        user_id = UUID(user_id_str)
    except ValueError:
        return None
    result = await db.execute(
        select(User).options(selectinload(User.profile)).where(User.id == user_id)
    )
    return result.scalar_one_or_none()


def require_role(*roles: str) -> Callable:
    """Return a dependency that enforces one of the given roles."""

    async def _role_checker(
        current_user: User = Depends(get_current_user),
    ) -> User:
        if current_user.role.value not in roles:
            raise InsufficientPermissionsError()
        return current_user

    return _role_checker