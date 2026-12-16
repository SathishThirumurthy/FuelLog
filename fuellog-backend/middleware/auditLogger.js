// ============================================================
//  FuelLog — middleware/auditLogger.js
//  Centralised audit trail writer.
//  Called from every route after meaningful user actions.
// ============================================================

const { getClientIP } = require('./errorLogger');

/**
 * Log an audit event to the audit_trail table.
 *
 * @param {object} req          - Express request object
 * @param {object} opts
 * @param {string} opts.action      - e.g. 'LOGIN_SUCCESS', 'CAR_DELETED'
 * @param {string} opts.category    - 'AUTH' | 'CAR' | 'FUEL' | 'SERVICE' | 'ADMIN'
 * @param {string} [opts.status]    - 'SUCCESS' | 'FAILURE' (default: 'SUCCESS')
 * @param {string} [opts.targetId]  - ID of affected resource
 * @param {string} [opts.targetName]- Human-readable label of affected resource
 * @param {string} [opts.detail]    - Optional extra context
 * @param {string} [opts.source]    - 'user' | 'admin' (default: 'user')
 * @param {number} [opts.userId]    - Override user ID (for cases before auth is set)
 * @param {string} [opts.userEmail] - Override user email
 */
async function logAudit(req, {
  action,
  category,
  status     = 'SUCCESS',
  targetId   = null,
  targetName = null,
  detail     = null,
  source     = 'user',
  userId     = null,
  userEmail  = null,
}) {
  try {
    const db = req?.app?.locals?.db;
    if (!db) return;

    const resolvedUserId    = userId    ?? req?.user?.userId    ?? null;
    const resolvedUserEmail = userEmail ?? req?.user?.email     ?? null;
    const ip                = getClientIP(req);

    await db.query(
      `INSERT INTO audit_trail
        (user_id, user_email, ip_address, action, category, status,
         target_id, target_name, detail, source)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [
        resolvedUserId,
        resolvedUserEmail  ? String(resolvedUserEmail).slice(0, 100)  : null,
        ip,
        String(action).slice(0, 100),
        String(category).slice(0, 50),
        String(status).slice(0, 20),
        targetId   ? String(targetId).slice(0, 100)   : null,
        targetName ? String(targetName).slice(0, 200) : null,
        detail     ? String(detail).slice(0, 1000)    : null,
        String(source).slice(0, 20),
      ]
    );
  } catch (err) {
    // Never let the audit logger crash the app
    console.error('⚠ auditLogger failed to write to DB:', err.message);
  }
}

module.exports = { logAudit };
