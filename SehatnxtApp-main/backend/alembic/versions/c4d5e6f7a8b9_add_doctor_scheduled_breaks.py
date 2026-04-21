"""Add doctor_scheduled_breaks for planned break windows.

Revision ID: c4d5e6f7a8b9
Revises: b1c2d3e4f5a6
Create Date: 2026-04-17
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "c4d5e6f7a8b9"
down_revision: Union[str, None] = "b1c2d3e4f5a6"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "doctor_scheduled_breaks",
        sa.Column("id", sa.UUID(), nullable=False, server_default=sa.text("gen_random_uuid()")),
        sa.Column("clinic_id", sa.UUID(), nullable=False),
        sa.Column("doctor_id", sa.UUID(), nullable=False),
        sa.Column("break_date", sa.Date(), nullable=False),
        sa.Column("start_time", sa.Time(), nullable=False),
        sa.Column("end_time", sa.Time(), nullable=False),
        sa.Column("reason", sa.String(length=500), nullable=True),
        sa.Column("created_at", sa.DateTime(), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["clinic_id"], ["clinics.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["doctor_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_doctor_scheduled_breaks_clinic_date", "doctor_scheduled_breaks", ["clinic_id", "break_date"]
    )
    op.create_index("ix_doctor_scheduled_breaks_doctor_id", "doctor_scheduled_breaks", ["doctor_id"])


def downgrade() -> None:
    op.drop_index("ix_doctor_scheduled_breaks_doctor_id", table_name="doctor_scheduled_breaks")
    op.drop_index("ix_doctor_scheduled_breaks_clinic_date", table_name="doctor_scheduled_breaks")
    op.drop_table("doctor_scheduled_breaks")
