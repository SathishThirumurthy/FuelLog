-- ============================================================
--  FuelLog — Admin Migration
--  Run once against your PostgreSQL database
-- ============================================================

-- 1. Add is_admin column to users
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS is_admin BOOLEAN NOT NULL DEFAULT FALSE;

-- 2. After you INSERT the admin user via bcrypt hash (see README),
--    mark them as admin:
UPDATE users SET is_admin = TRUE WHERE email = 'admin';

-- 3. Verify
SELECT id, email, status, is_admin, created_at FROM users ORDER BY created_at;
