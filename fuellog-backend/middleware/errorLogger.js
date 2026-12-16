// ============================================================
//  FuelLog — middleware/errorLogger.js
//  Centralised error logger — writes to error_logs table
//  Called from all route catch blocks + global error handler
// ============================================================

// Fields that must NEVER be stored in the error log
const SENSITIVE_FIELDS = [
  'password', 'password_hash', 'confirm_password',
  'token', 'reset_token', 'verify_token',
  'jwt', 'secret', 'authorization',
];

// Strip sensitive fields from request body before logging
function sanitiseBody(body) {
  if (!body || typeof body !== 'object') return null;
  const clean = { ...body };
  SENSITIVE_FIELDS.forEach(field => {
    if (clean[field] !== undefined) clean[field] = '[REDACTED]';
  });
  try {
    return JSON.stringify(clean).slice(0, 2000); // cap at 2000 chars
  } catch {
    return null;
  }
}

// Get real client IP — handles proxy headers (Railway, Render, nginx)
function getClientIP(req) {
  const forwarded = req.headers['x-forwarded-for'];
  if (forwarded) return forwarded.split(',')[0].trim();
  return req.socket?.remoteAddress || req.ip || 'unknown';
}

// ── Main logger function ──────────────────────────────────────
// Call this from any catch block:
//   await logError(req, { type, message, stack, status })
async function logError(req, { type = 'ServerError', message, stack, status = 500, source = 'server' }) {
  // Always log to terminal too (for local dev visibility)
  console.error(`[${type}] ${status} ${req?.method || ''} ${req?.path || ''} — ${message}`);
  if (stack) console.error(stack);

  try {
    const db = req?.app?.locals?.db;
    if (!db) return; // safety — if DB not available, don't crash the error handler itself

    await db.query(
      `INSERT INTO error_logs
        (user_id, ip_address, method, path, status_code, error_type, message, stack, request_body, source)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        req?.user?.userId  || null,
        getClientIP(req),
        req?.method        || null,
        req?.path          || req?.url || null,
        status,
        type,
        message            ? String(message).slice(0, 1000) : null,
        stack              ? String(stack).slice(0, 5000)   : null,
        sanitiseBody(req?.body),
        source,
      ]
    );
  } catch (logErr) {
    // Never let the logger itself crash the app
    console.error('⚠ errorLogger failed to write to DB:', logErr.message);
  }
}

module.exports = { logError, sanitiseBody, getClientIP };
