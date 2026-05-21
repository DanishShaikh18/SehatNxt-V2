"""Add online_slots and online_appointments tables for video consultations.

Revision ID: e2f3a4b5c6d7
Revises: d1e2f3a4b5c6
Create Date: 2026-05-21

Idempotent: uses IF NOT EXISTS for tables and indexes (safe if created manually).
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "e2f3a4b5c6d7"
down_revision: Union[str, None] = "d1e2f3a4b5c6"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Create enum type for appointment status
    op.execute(
        sa.text(
            """
            DO $$
            BEGIN
              IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'online_appointment_status') THEN
                CREATE TYPE online_appointment_status AS ENUM ('booked', 'active', 'completed', 'cancelled');
              END IF;
            END $$;
            """
        )
    )

    # Create online_slots table
    op.execute(
        sa.text(
            """
            CREATE TABLE IF NOT EXISTS online_slots (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                doctor_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                clinic_id UUID NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
                date DATE NOT NULL,
                start_time TIME NOT NULL,
                end_time TIME NOT NULL,
                duration_minutes INTEGER NOT NULL,
                is_active BOOLEAN NOT NULL DEFAULT TRUE,
                created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT now(),
                updated_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT now()
            );
            """
        )
    )
    op.execute(
        sa.text(
            "CREATE INDEX IF NOT EXISTS ix_online_slots_doctor_date "
            "ON online_slots (doctor_id, date);"
        )
    )

    # Create online_appointments table
    op.execute(
        sa.text(
            """
            CREATE TABLE IF NOT EXISTS online_appointments (
                id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
                slot_id UUID UNIQUE NOT NULL REFERENCES online_slots(id) ON DELETE CASCADE,
                doctor_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                patient_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                scheduled_at TIMESTAMPTZ NOT NULL,
                status online_appointment_status NOT NULL DEFAULT 'booked',
                daily_room_url VARCHAR(500) NOT NULL,
                daily_room_name VARCHAR(255) NOT NULL,
                created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT now(),
                updated_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT now()
            );
            """
        )
    )
    op.execute(
        sa.text(
            "CREATE INDEX IF NOT EXISTS ix_online_appointments_doctor_id "
            "ON online_appointments (doctor_id);"
        )
    )
    op.execute(
        sa.text(
            "CREATE INDEX IF NOT EXISTS ix_online_appointments_patient_id "
            "ON online_appointments (patient_id);"
        )
    )


def downgrade() -> None:
    op.execute(sa.text("DROP TABLE IF EXISTS online_appointments;"))
    op.execute(sa.text("DROP TABLE IF EXISTS online_slots;"))
    op.execute(sa.text("DROP TYPE IF EXISTS online_appointment_status;"))
