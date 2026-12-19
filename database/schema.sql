-- ============================================================
--  FuelLog — Clean production schema (no sample data)
--  Run ONCE on a new empty database (Supabase → SQL Editor).
--  Equivalent of: base schema + alter_users_table + migrations
--                 + add_user_id_to_tables + add_admin
--                 + error_logs + audit_trail
--  Safe to re-run (IF NOT EXISTS everywhere).
-- ============================================================

-- ── users ───────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
  id                   SERIAL       PRIMARY KEY,
  email                VARCHAR(100) NOT NULL UNIQUE,
  password_hash        VARCHAR(255) NOT NULL,
  status               VARCHAR(20)  DEFAULT 'pending',   -- 'pending' | 'verified'
  verify_token         VARCHAR(255),
  reset_token          VARCHAR(255),
  reset_token_expires  TIMESTAMP,
  is_admin             BOOLEAN      NOT NULL DEFAULT FALSE,
  created_at           TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
  last_login           TIMESTAMP
);

-- ── cars ────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS cars (
  id          VARCHAR(50)  PRIMARY KEY,
  name        VARCHAR(100) NOT NULL,
  country     CHAR(2)      NOT NULL DEFAULT 'IN',
  fuel_type   VARCHAR(10)  NOT NULL DEFAULT 'gas' CHECK (fuel_type IN ('gas','electric')),
  purchased   DATE,
  sold        DATE,
  note        TEXT,
  reg         VARCHAR(30),
  active      BOOLEAN      DEFAULT FALSE,
  user_id     INTEGER      REFERENCES users(id) ON DELETE CASCADE,
  created_at  TIMESTAMP    DEFAULT CURRENT_TIMESTAMP
);

-- ── fuel_entries ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS fuel_entries (
  id             VARCHAR(50)   PRIMARY KEY,
  car_id         VARCHAR(50)   NOT NULL REFERENCES cars(id) ON DELETE CASCADE,
  entry_date     DATE          NOT NULL,
  odometer_km    NUMERIC(10,2) NOT NULL,
  fuel_qty       NUMERIC(8,2)  NOT NULL,
  price_per_unit NUMERIC(8,2)  DEFAULT 0,
  distance_km    NUMERIC(10,2),
  mileage        NUMERIC(8,2),
  amount         NUMERIC(10,2),
  place          VARCHAR(200),
  user_id        INTEGER       REFERENCES users(id) ON DELETE CASCADE,
  created_at     TIMESTAMP     DEFAULT CURRENT_TIMESTAMP
);

-- ── service_entries ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS service_entries (
  id            VARCHAR(50)   PRIMARY KEY,
  car_id        VARCHAR(50)   NOT NULL REFERENCES cars(id) ON DELETE CASCADE,
  service_date  DATE          NOT NULL,
  odometer_km   NUMERIC(10,2),
  amount        NUMERIC(10,2),
  remarks       TEXT,
  user_id       INTEGER       REFERENCES users(id) ON DELETE CASCADE,
  created_at    TIMESTAMP     DEFAULT CURRENT_TIMESTAMP
);

-- ── error_logs ──────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS error_logs (
  id           SERIAL PRIMARY KEY,
  timestamp    TIMESTAMP NOT NULL DEFAULT NOW(),
  user_id      INTEGER REFERENCES users(id) ON DELETE SET NULL,
  ip_address   VARCHAR(45),
  method       VARCHAR(10),
  path         VARCHAR(500),
  status_code  INTEGER,
  error_type   VARCHAR(100),
  message      TEXT,
  stack        TEXT,
  request_body TEXT,
  source       VARCHAR(20) DEFAULT 'server'
);

-- ── audit_trail ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS audit_trail (
  id          SERIAL PRIMARY KEY,
  timestamp   TIMESTAMP    NOT NULL DEFAULT NOW(),
  user_id     INTEGER      REFERENCES users(id) ON DELETE SET NULL,
  user_email  VARCHAR(100),
  ip_address  VARCHAR(45),
  action      VARCHAR(100) NOT NULL,
  category    VARCHAR(50)  NOT NULL,
  status      VARCHAR(20)  NOT NULL DEFAULT 'SUCCESS',
  target_id   VARCHAR(100),
  target_name VARCHAR(200),
  detail      TEXT,
  source      VARCHAR(20)  NOT NULL DEFAULT 'user'
);

-- ── indexes ─────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_cars_user_id            ON cars(user_id);
CREATE INDEX IF NOT EXISTS idx_fuel_entries_car_id     ON fuel_entries(car_id);
CREATE INDEX IF NOT EXISTS idx_fuel_entries_date       ON fuel_entries(entry_date);
CREATE INDEX IF NOT EXISTS idx_fuel_entries_car_date   ON fuel_entries(car_id, entry_date);
CREATE INDEX IF NOT EXISTS idx_fuel_entries_user_id    ON fuel_entries(user_id);
CREATE INDEX IF NOT EXISTS idx_service_entries_car_id  ON service_entries(car_id);
CREATE INDEX IF NOT EXISTS idx_service_entries_date    ON service_entries(service_date);
CREATE INDEX IF NOT EXISTS idx_service_entries_user_id ON service_entries(user_id);
CREATE INDEX IF NOT EXISTS idx_error_logs_timestamp    ON error_logs(timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_error_logs_user_id      ON error_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_error_logs_status       ON error_logs(status_code);
CREATE INDEX IF NOT EXISTS idx_audit_timestamp         ON audit_trail(timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_audit_user_id           ON audit_trail(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_category          ON audit_trail(category);
CREATE INDEX IF NOT EXISTS idx_audit_action            ON audit_trail(action);
CREATE INDEX IF NOT EXISTS idx_audit_status            ON audit_trail(status);

-- ── Supabase: block direct access through its public REST API ──
-- FuelLog talks to the DB only through its own backend (which connects
-- as a privileged role and bypasses RLS). Enabling RLS with no policies
-- means the Supabase anon/public API key can read nothing.
ALTER TABLE users           ENABLE ROW LEVEL SECURITY;
ALTER TABLE cars            ENABLE ROW LEVEL SECURITY;
ALTER TABLE fuel_entries    ENABLE ROW LEVEL SECURITY;
ALTER TABLE service_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE error_logs      ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_trail     ENABLE ROW LEVEL SECURITY;
