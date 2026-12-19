-- ============================================================
--  FuelLog Migration — Error Logging
--  Run once against your PostgreSQL database
-- ============================================================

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
  source       VARCHAR(20) DEFAULT 'server'  -- 'server' | 'client'
);

-- Index for common admin queries
CREATE INDEX IF NOT EXISTS idx_error_logs_timestamp  ON error_logs(timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_error_logs_user_id    ON error_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_error_logs_status     ON error_logs(status_code);

-- Verify
SELECT column_name, data_type FROM information_schema.columns
WHERE table_name = 'error_logs' ORDER BY ordinal_position;
