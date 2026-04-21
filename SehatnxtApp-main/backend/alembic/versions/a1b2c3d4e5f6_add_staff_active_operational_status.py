"""add staff is_staff_active and clinics.operational_status

Revision ID: a1b2c3d4e5f6
Revises: 44deb8ca3e86
Create Date: 2026-04-11

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "a1b2c3d4e5f6"
down_revision: Union[str, None] = "44deb8ca3e86"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "clinics",
        sa.Column("operational_status", sa.String(length=32), server_default="open", nullable=False),
    )
    op.add_column(
        "doctor_profiles",
        sa.Column("is_staff_active", sa.Boolean(), server_default=sa.text("true"), nullable=False),
    )
    op.add_column(
        "receptionist_profiles",
        sa.Column("is_staff_active", sa.Boolean(), server_default=sa.text("true"), nullable=False),
    )


def downgrade() -> None:
    op.drop_column("receptionist_profiles", "is_staff_active")
    op.drop_column("doctor_profiles", "is_staff_active")
    op.drop_column("clinics", "operational_status")
