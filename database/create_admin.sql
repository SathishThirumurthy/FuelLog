-- ============================================================
--  Create the admin user. Run AFTER schema.sql.
--  1. On your Mac:  cd fuellog-backend && node scripts/hash-password.js
--  2. Paste the printed hash below in place of PASTE_BCRYPT_HASH_HERE
--     (keep the single quotes), then run in the Supabase SQL Editor.
--  Never commit the real hash to GitHub — edit it in the SQL Editor only.
-- ============================================================
INSERT INTO users (email, password_hash, status, is_admin)
VALUES ('admin', 'PASTE_BCRYPT_HASH_HERE', 'verified', TRUE)
ON CONFLICT (email) DO NOTHING;

SELECT id, email, status, is_admin FROM users WHERE is_admin = TRUE;
