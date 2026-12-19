-- ============================================================
--  FuelLog Migrations — Run these once in order
--  File: database/migrations.sql
-- ============================================================

-- ── MIGRATION 1: Forgot Password support ─────────────────────
-- Adds reset_token + expiry columns to users table

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS reset_token         VARCHAR(255),
  ADD COLUMN IF NOT EXISTS reset_token_expires TIMESTAMP;

-- ── MIGRATION 2: Electric Vehicle support ────────────────────
-- Adds fuel_type column to cars table

ALTER TABLE cars
  ADD COLUMN IF NOT EXISTS fuel_type VARCHAR(10) NOT NULL DEFAULT 'gas';

ALTER TABLE cars
  DROP CONSTRAINT IF EXISTS cars_fuel_type_check;

ALTER TABLE cars
  ADD CONSTRAINT cars_fuel_type_check
  CHECK (fuel_type IN ('gas', 'electric'));

-- ── Verify ────────────────────────────────────────────────────
SELECT id, email, status, reset_token, reset_token_expires FROM users;
SELECT id, name, country, fuel_type FROM cars ORDER BY created_at;
