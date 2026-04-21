-- Align `public.queue_slots` with the FastAPI `Slot` model (see app/models/slot.py).
-- Table/column names are configurable via backend/.env:
--   SLOT_TABLE_NAME=queue_slots   (use `slots` for legacy Alembic 44deb8ca3e86)
--   SLOT_DATE_COLUMN=slot_date    (use `date` if your table has no slot_date column)
--
-- Run in Supabase SQL editor or psql against the same DB as DATABASE_URL.

ALTER TABLE IF EXISTS public.queue_slots
  ADD COLUMN IF NOT EXISTS is_active boolean NOT NULL DEFAULT true;

ALTER TABLE IF EXISTS public.queue_slots
  ADD COLUMN IF NOT EXISTS booked_count integer NOT NULL DEFAULT 0;

ALTER TABLE IF EXISTS public.queue_slots
  ADD COLUMN IF NOT EXISTS max_patients integer NOT NULL DEFAULT 1;

-- If your table has `date` but the app defaults to expecting `slot_date`, either:
--   ALTER TABLE public.queue_slots RENAME COLUMN date TO slot_date;
-- or set SLOT_DATE_COLUMN=date in backend/.env (no rename).

-- Legacy table `slots` (Alembic) already uses column `date`; set:
--   SLOT_TABLE_NAME=slots
--   SLOT_DATE_COLUMN=date
