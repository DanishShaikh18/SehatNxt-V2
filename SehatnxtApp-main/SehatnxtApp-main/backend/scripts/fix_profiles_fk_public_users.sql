-- =============================================================================
-- Repoint public.profiles.id FK: auth.users -> public.users
-- =============================================================================
-- Run in Supabase SQL editor (or psql) when you see:
--   ForeignKeyViolationError: profiles_id_fkey ... Key (id)=(...) is not present
--   in table "users"
--
-- Cause: Legacy Supabase scripts set profiles.id -> auth.users(id), but SehatNxt
-- FastAPI registers users in public.users only. The FK must reference public.users.
--
-- BEFORE YOU RUN:
-- 1) Backup / use a maintenance window.
-- 2) Orphan check: every profiles.id should exist in public.users after this change.
--    If you only use FastAPI + public.users, you are fine.
-- 3) If you still use Supabase Auth (auth.users) AND the trigger
--    public.handle_new_user / on_auth_user_created inserts into profiles, you must
--    either mirror those users into public.users with the same id, or drop that
--    trigger — otherwise Auth signups and FK to public.users will conflict.
-- =============================================================================

-- Preview orphans (profiles without a matching public.users row)
-- SELECT p.id FROM public.profiles p
-- LEFT JOIN public.users u ON u.id = p.id
-- WHERE u.id IS NULL;

BEGIN;

ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_id_fkey;

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_id_fkey
  FOREIGN KEY (id) REFERENCES public.users(id) ON DELETE CASCADE;

COMMIT;

-- Verify
-- SELECT conname, pg_get_constraintdef(oid)
-- FROM pg_constraint
-- WHERE conrelid = 'public.profiles'::regclass AND conname = 'profiles_id_fkey';
