"""Add queue_tokens.booking_type enum column if missing.

Revision ID: a9b0c1d2e3f4
Revises: f7e8d9c0b1a2
Create Date: 2026-04-17

Fixes DBs where `queue_tokens` exists without `booking_type` (partial / manual schema).
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "a9b0c1d2e3f4"
down_revision: Union[str, None] = "f7e8d9c0b1a2"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute(
        sa.text(
            """
            DO $$
            BEGIN
              IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'booking_type') THEN
                CREATE TYPE booking_type AS ENUM ('online', 'walkin');
              END IF;
            END$$;
            """
        )
    )
    op.execute(
        sa.text(
            """
            DO $$
            BEGIN
              IF EXISTS (
                SELECT 1 FROM information_schema.tables
                WHERE table_schema = 'public' AND table_name = 'queue_tokens'
              ) AND NOT EXISTS (
                SELECT 1 FROM information_schema.columns
                WHERE table_schema = 'public' AND table_name = 'queue_tokens'
                  AND column_name = 'booking_type'
              ) THEN
                ALTER TABLE queue_tokens
                  ADD COLUMN booking_type booking_type NOT NULL DEFAULT 'walkin'::booking_type;
              END IF;
            END$$;
            """
        )
    )


def downgrade() -> None:
    op.execute(sa.text("ALTER TABLE queue_tokens DROP COLUMN IF EXISTS booking_type"))
    op.execute(sa.text("DROP TYPE IF EXISTS booking_type"))
