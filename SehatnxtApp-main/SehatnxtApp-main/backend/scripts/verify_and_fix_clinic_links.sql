-- Run in Supabase SQL Editor (or psql) against the SAME database your API uses.
-- 1) Inspect owner ↔ clinic ↔ profiles linkage
-- 2) Optional: sync profiles.clinic_id from clinics.owner_doctor_id when missing

-- ─── A. Read-only checks ─────────────────────────────────────────────────────

-- Clinics with owner id
SELECT id, name, owner_doctor_id, is_active
FROM clinics
ORDER BY id;

-- Doctor rows in unified profiles: must have clinic_id set for patient browse API
SELECT p.id AS user_id, u.email, u.status AS user_status, p.clinic_id, p.is_clinic_owner, c.name AS clinic_name
FROM profiles p
JOIN users u ON u.id = p.id
LEFT JOIN clinics c ON c.id = p.clinic_id
WHERE p.role = 'doctor'
ORDER BY p.id::text;

-- Mismatch: user owns a clinic row but profile.clinic_id is NULL
SELECT c.id AS clinic_id, c.name, c.owner_doctor_id, p.clinic_id AS profile_clinic_id
FROM clinics c
JOIN profiles p ON p.id = c.owner_doctor_id AND p.role = 'doctor'
WHERE p.clinic_id IS DISTINCT FROM c.id OR p.clinic_id IS NULL;

-- ─── B. Fix: copy owned clinic id into profiles (review then run) ─────
-- Uncomment to apply:

-- UPDATE profiles p
-- SET clinic_id = c.id,
--     is_clinic_owner = TRUE,
--     is_staff_active = COALESCE(p.is_staff_active, TRUE)
-- FROM clinics c
-- WHERE c.owner_doctor_id = p.id
--   AND p.role = 'doctor'
--   AND (p.clinic_id IS NULL OR p.clinic_id IS DISTINCT FROM c.id);

-- ─── C. Patient app browse needs: users.status in (approved, active), clinic active ─
-- List doctors that still would NOT appear in GET /api/v1/doctor/
SELECT u.id, u.email, u.status, p.clinic_id, c.is_active AS clinic_active
FROM users u
JOIN profiles p ON p.id = u.id AND p.role = 'doctor'
LEFT JOIN clinics c ON c.id = p.clinic_id
WHERE u.role = 'doctor'
  AND (
    u.status NOT IN ('approved', 'active')
    OR p.clinic_id IS NULL
    OR c.id IS NULL
    OR c.is_active IS NOT TRUE
    OR COALESCE(p.is_active, TRUE) IS NOT TRUE
  );
