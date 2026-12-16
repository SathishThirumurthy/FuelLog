// ============================================================
//  FuelLog — middleware/adminAuth.js
//  Verifies the request has a valid JWT AND is_admin = true
//  Always applied AFTER the regular auth middleware
// ============================================================

const jwt = require('jsonwebtoken');

module.exports = async function adminAuth(req, res, next) {
  // Expect: Authorization: Bearer <token>
  const header = req.headers['authorization'];
  const token  = header && header.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) {
    return res.status(401).json({ error: 'Admin access required' });
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);

    // Double-check is_admin flag directly in the DB (don't just trust the token)
    const db     = req.app.locals.db;
    const result = await db.query(
      'SELECT id, email, is_admin FROM users WHERE id = $1',
      [payload.userId]
    );

    if (result.rows.length === 0 || !result.rows[0].is_admin) {
      return res.status(403).json({ error: 'Forbidden: admin access only' });
    }

    req.user = payload;
    next();

  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired admin token' });
  }
};
