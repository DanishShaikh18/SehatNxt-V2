"""add clinic_code latitude longitude to clinics

Revision ID: c3d4e5f6a7b8
Revises: a1b2c3d4e5f6
Create Date: 2026-04-18

Idempotent ADD COLUMN IF NOT EXISTS for Supabase where columns may already exist.
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "c3d4e5f6a7b8"
down_revision: Union[str, None] = "a1b2c3d4e5f6"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute(
        sa.text(
            """
            ALTER TABLE clinics ADD COLUMN IF NOT EXISTS clinic_code VARCHAR(32);
            ALTER TABLE clinics ADD COLUMN IF NOT EXISTS latitude DOUBLE PRECISION;
            ALTER TABLE clinics ADD COLUMN IF NOT EXISTS longitude DOUBLE PRECISION;
            """
        )
    )
    op.execute(sa.text("UPDATE clinics SET clinic_code = 'c-' || id::text WHERE clinic_code IS NULL"))
    op.execute(sa.text("ALTER TABLE clinics ALTER COLUMN clinic_code SET NOT NULL"))
    op.execute(
        sa.text("CREATE UNIQUE INDEX IF NOT EXISTS ix_clinics_clinic_code ON clinics (clinic_code)")
    )


def downgrade() -> None:
    op.execute(sa.text("DROP INDEX IF EXISTS ix_clinics_clinic_code"))
    op.execute(sa.text("ALTER TABLE clinics DROP COLUMN IF EXISTS longitude"))
    op.execute(sa.text("ALTER TABLE clinics DROP COLUMN IF EXISTS latitude"))
    op.execute(sa.text("ALTER TABLE clinics DROP COLUMN IF EXISTS clinic_code"))
