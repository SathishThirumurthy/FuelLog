-- ============================================================
--  FuelLog Migration — Audit Trail
--  Run once against your PostgreSQL database
-- ============================================================

CREATE TABLE IF NOT EXISTS audit_trail (
  id          SERIAL PRIMARY KEY,
  timestamp   TIMESTAMP    NOT NULL DEFAULT NOW(),
  user_id     INTEGER      REFERENCES users(id) ON DELETE SET NULL,
  user_email  VARCHAR(100),            -- email snapshot (survives user deletion)
  ip_address  VARCHAR(45),
  action      VARCHAR(100) NOT NULL,   -- e.g. 'LOGIN_SUCCESS', 'CAR_DELETED'
  category    VARCHAR(50)  NOT NULL,   -- 'AUTH' | 'CAR' | 'FUEL' | 'SERVICE' | 'ADMIN'
  status      VARCHAR(20)  NOT NULL DEFAULT 'SUCCESS', -- 'SUCCESS' | 'FAILURE'
  target_id   VARCHAR(100),            -- ID of affected resource (car_id, entry_id etc.)
  target_name VARCHAR(200),            -- Human label e.g. "Maruti Baleno"
  detail      TEXT,                    -- Optional extra context
  source      VARCHAR(20)  NOT NULL DEFAULT 'user' -- 'user' | 'admin'
);

-- Indexes for common admin queries
CREATE INDEX IF NOT EXISTS idx_audit_timestamp  ON audit_trail(timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_audit_user_id    ON audit_trail(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_category   ON audit_trail(category);
CREATE INDEX IF NOT EXISTS idx_audit_action     ON audit_trail(action);
CREATE INDEX IF NOT EXISTS idx_audit_status     ON audit_trail(status);

-- Verify
SELECT column_name, data_type
FROM information_schema.columns
WHERE table_name = 'audit_trail'
ORDER BY ordinal_position;
