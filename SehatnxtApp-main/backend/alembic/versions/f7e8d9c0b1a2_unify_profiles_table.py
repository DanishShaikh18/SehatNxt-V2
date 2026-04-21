"""Unify doctor_profiles and receptionist_profiles into profiles.

Revision ID: f7e8d9c0b1a2
Revises: c3d4e5f6a7b8
Create Date: 2026-04-17

Idempotent: safe if `profiles` already exists (manual Supabase migration) or if old
tables are already dropped — migrates data when `doctor_profiles` / `receptionist_profiles`
are still present.
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "f7e8d9c0b1a2"
down_revision: Union[str, None] = "c3d4e5f6a7b8"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.execute(
        sa.text(
            """
            CREATE TABLE IF NOT EXISTS profiles (
                id UUID NOT NULL PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
                role VARCHAR(32),
                registration_number VARCHAR(100),
                registration_year INTEGER,
                qualification VARCHAR(255),
                specialization VARCHAR(255),
                experience_years INTEGER,
                avg_consultation_time INTEGER NOT NULL DEFAULT 15,
                working_days JSON NOT NULL DEFAULT '[]'::json,
                daily_schedule JSON NOT NULL DEFAULT '[]'::json,
                clinic_id INTEGER REFERENCES clinics(id) ON DELETE SET NULL,
                is_clinic_owner BOOLEAN NOT NULL DEFAULT FALSE,
                is_staff_active BOOLEAN NOT NULL DEFAULT TRUE,
                is_active BOOLEAN NOT NULL DEFAULT TRUE,
                created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT now(),
                updated_at TIMESTAMP WITHOUT TIME ZONE NOT NULL DEFAULT now()
            );
            """
        )
    )
    op.execute(
        sa.text(
            """
            ALTER TABLE profiles ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;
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
                WHERE table_schema = 'public' AND table_name = 'doctor_profiles'
              ) THEN
                INSERT INTO profiles (
                  id, role, registration_number, registration_year, qualification, specialization,
                  experience_years, avg_consultation_time, working_days, daily_schedule,
                  clinic_id, is_clinic_owner, is_staff_active, is_active, created_at, updated_at
                )
                SELECT
                  user_id,
                  'doctor',
                  registration_number,
                  registration_year,
                  qualification,
                  specialization,
                  experience_years,
                  avg_consultation_time,
                  working_days,
                  daily_schedule,
                  clinic_id,
                  is_clinic_owner,
                  is_staff_active,
                  TRUE,
                  created_at,
                  updated_at
                FROM doctor_profiles
                ON CONFLICT (id) DO UPDATE SET
                  role = EXCLUDED.role,
                  registration_number = COALESCE(profiles.registration_number, EXCLUDED.registration_number),
                  registration_year = COALESCE(profiles.registration_year, EXCLUDED.registration_year),
                  qualification = COALESCE(profiles.qualification, EXCLUDED.qualification),
                  specialization = COALESCE(profiles.specialization, EXCLUDED.specialization),
                  experience_years = COALESCE(profiles.experience_years, EXCLUDED.experience_years),
                  avg_consultation_time = EXCLUDED.avg_consultation_time,
                  working_days = EXCLUDED.working_days,
                  daily_schedule = EXCLUDED.daily_schedule,
                  clinic_id = COALESCE(profiles.clinic_id, EXCLUDED.clinic_id),
                  is_clinic_owner = EXCLUDED.is_clinic_owner,
                  is_staff_active = EXCLUDED.is_staff_active,
                  updated_at = EXCLUDED.updated_at;
              END IF;
            END $$;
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
                WHERE table_schema = 'public' AND table_name = 'receptionist_profiles'
              ) THEN
                INSERT INTO profiles (
                  id, role, clinic_id, is_staff_active, is_active, created_at, updated_at
                )
                SELECT
                  user_id,
                  'receptionist',
                  clinic_id,
                  is_staff_active,
                  TRUE,
                  created_at,
                  updated_at
                FROM receptionist_profiles
                ON CONFLICT (id) DO UPDATE SET
                  role = EXCLUDED.role,
                  clinic_id = COALESCE(profiles.clinic_id, EXCLUDED.clinic_id),
                  is_staff_active = EXCLUDED.is_staff_active,
                  updated_at = EXCLUDED.updated_at;
              END IF;
            END $$;
            """
        )
    )
    op.execute(
        sa.text(
            """
            UPDATE profiles p
            SET role = u.role::text
            FROM users u
            WHERE p.id = u.id AND (p.role IS NULL OR trim(p.role) = '');
            """
        )
    )
    op.execute(sa.text("DROP TABLE IF EXISTS receptionist_profiles CASCADE;"))
    op.execute(sa.text("DROP TABLE IF EXISTS doctor_profiles CASCADE;"))
    op.execute(
        sa.text(
            "CREATE INDEX IF NOT EXISTS ix_profiles_clinic_id ON profiles (clinic_id);"
        )
    )
    op.execute(
        sa.text(
            "CREATE INDEX IF NOT EXISTS ix_profiles_role ON profiles (role);"
        )
    )


def downgrade() -> None:
    # Manual forward-only migration; recreating split tables would lose unified semantics.
    pass
