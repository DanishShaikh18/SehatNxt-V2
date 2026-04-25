"""Follow-up flags on queue_tokens and appointments (completed_at, queue link).

Revision ID: d1e2f3a4b5c6
Revises: c4d5e6f7a8b9
Create Date: 2026-04-23
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "d1e2f3a4b5c6"
down_revision: Union[str, None] = "c4d5e6f7a8b9"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute(
        sa.text(
            """
            ALTER TABLE queue_tokens
            ADD COLUMN IF NOT EXISTS is_follow_up BOOLEAN NOT NULL DEFAULT false;
            """
        )
    )
    op.execute(
        sa.text(
            """
            ALTER TABLE queue_tokens
            ADD COLUMN IF NOT EXISTS follow_up_date DATE NULL;
            """
        )
    )
    op.execute(
        sa.text(
            """
            ALTER TABLE queue_tokens
            ADD COLUMN IF NOT EXISTS follow_up_instructions TEXT NULL;
            """
        )
    )
    op.execute(
        sa.text(
            """
            ALTER TABLE appointments
            ADD COLUMN IF NOT EXISTS is_follow_up BOOLEAN NOT NULL DEFAULT false;
            """
        )
    )
    op.execute(
        sa.text(
            """
            ALTER TABLE appointments
            ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ NULL;
            """
        )
    )
    op.execute(
        sa.text(
            """
            ALTER TABLE appointments
            ADD COLUMN IF NOT EXISTS follow_up_date DATE NULL;
            """
        )
    )
    op.execute(
        sa.text(
            """
            ALTER TABLE appointments
            ADD COLUMN IF NOT EXISTS follow_up_instructions TEXT NULL;
            """
        )
    )
    op.execute(
        sa.text(
            """
            ALTER TABLE appointments
            ADD COLUMN IF NOT EXISTS queue_token_id UUID NULL
            REFERENCES queue_tokens(id) ON DELETE SET NULL;
            """
        )
    )
    op.execute(
        sa.text(
            "CREATE INDEX IF NOT EXISTS ix_appointments_queue_token_id ON appointments (queue_token_id);"
        )
    )
    op.execute(
        sa.text(
            "CREATE UNIQUE INDEX IF NOT EXISTS uq_appointments_queue_token_id "
            "ON appointments (queue_token_id) WHERE queue_token_id IS NOT NULL;"
        )
    )
    op.execute(
        sa.text(
            "CREATE INDEX IF NOT EXISTS ix_appointments_clinic_date_followup "
            "ON appointments (clinic_id, appointment_date) WHERE is_follow_up = true AND status = 'completed';"
        )
    )


def downgrade() -> None:
    op.execute(sa.text("DROP INDEX IF EXISTS ix_appointments_clinic_date_followup;"))
    op.execute(sa.text("DROP INDEX IF EXISTS uq_appointments_queue_token_id;"))
    op.execute(sa.text("DROP INDEX IF EXISTS ix_appointments_queue_token_id;"))
    for tbl, col in [
        ("appointments", "queue_token_id"),
        ("appointments", "follow_up_instructions"),
        ("appointments", "follow_up_date"),
        ("appointments", "completed_at"),
        ("appointments", "is_follow_up"),
        ("queue_tokens", "follow_up_instructions"),
        ("queue_tokens", "follow_up_date"),
        ("queue_tokens", "is_follow_up"),
    ]:
        op.execute(sa.text(f"ALTER TABLE {tbl} DROP COLUMN IF EXISTS {col};"))
