"""Add appointments table for dashboard counts (indexed clinic_id + appointment_date).

Revision ID: b1c2d3e4f5a6
Revises: a9b0c1d2e3f4
Create Date: 2026-04-20

Idempotent: uses IF NOT EXISTS for table and indexes (safe if you created the table manually).
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "b1c2d3e4f5a6"
down_revision: Union[str, None] = "a9b0c1d2e3f4"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute(
        sa.text(
            """
            CREATE TABLE IF NOT EXISTS appointments (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                clinic_id UUID NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
                doctor_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                patient_id UUID REFERENCES users(id) ON DELETE SET NULL,
                appointment_date DATE NOT NULL,
                status VARCHAR(32) NOT NULL DEFAULT 'scheduled',
                created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT now()
            );
            """
        )
    )
    op.execute(
        sa.text(
            "CREATE INDEX IF NOT EXISTS ix_appointments_clinic_appointment_date "
            "ON appointments (clinic_id, appointment_date);"
        )
    )
    op.execute(
        sa.text(
            "CREATE INDEX IF NOT EXISTS ix_appointments_appointment_date ON appointments (appointment_date);"
        )
    )


def downgrade() -> None:
    op.execute(sa.text("DROP TABLE IF EXISTS appointments;"))
