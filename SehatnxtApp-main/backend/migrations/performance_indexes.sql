-- Performance indexes for queue_tokens (PostgreSQL).
-- Run outside a transaction: psql "$DATABASE_URL" -f migrations/performance_indexes.sql
--
-- Note: the ORM column for queue day is named ``date`` (not ``queue_date``).

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_queue_clinic_date_status
  ON queue_tokens (clinic_id, date, status);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_queue_doctor_date
  ON queue_tokens (doctor_id, date);

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_queue_clinic_date
  ON queue_tokens (clinic_id, date);

-- Helps fast slot-conflict checks (active tokens only).
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_queue_slot_active
  ON queue_tokens (slot_id)
  WHERE status <> 'cancelled';
