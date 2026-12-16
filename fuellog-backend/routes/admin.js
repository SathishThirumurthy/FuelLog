// ============================================================
//  FuelLog Backend — routes/admin.js
//  All routes protected by adminAuth middleware (is_admin=true)
// ============================================================

const express        = require('express');
const router         = express.Router();
const bcrypt         = require('bcrypt');
const jwt            = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const { logAudit }   = require('../middleware/auditLogger');


// ============================================================
//  POST /api/admin/login
//  Admin-specific login — returns a short-lived token (2h)
//  Public route (no middleware) — adminAuth applied in server.js
//  only for the other admin routes
// ============================================================
router.post('/login', async (req, res) => {
  const db = req.app.locals.db;
  const { email, password } = req.body;

  if (!email || !password)
    return res.status(400).json({ error: 'Email and password are required' });

  try {
    const result = await db.query(
      'SELECT * FROM users WHERE email = $1 AND is_admin = TRUE',
      [email.toLowerCase()]
    );

    if (result.rows.length === 0)
      return res.status(401).json({ error: 'Invalid credentials or not an admin account' });

    const user = result.rows[0];
    const match = await bcrypt.compare(password, user.password_hash);
    if (!match)
      return res.status(401).json({ error: 'Invalid credentials or not an admin account' });

    // Short-lived token: 2 hours
    const token = jwt.sign(
      { userId: user.id, email: user.email, isAdmin: true },
      process.env.JWT_SECRET,
      { expiresIn: '2h' }
    );

    res.json({ token, admin: { id: user.id, email: user.email } });
    await logAudit(req, { action: 'ADMIN_LOGIN', category: 'ADMIN', source: 'admin', userId: user.id, userEmail: user.email, detail: 'Admin logged in successfully' });

  } catch (err) {
    console.error('Admin login error:', err.message);
    res.status(500).json({ error: 'Login failed' });
  }
});


// ============================================================
//  GET /api/admin/users
//  List all non-admin users with their record counts
// ============================================================
router.get('/users', async (req, res) => {
  const db = req.app.locals.db;
  try {
    const result = await db.query(`
      SELECT
        u.id,
        u.email,
        u.status,
        u.created_at,
        u.last_login,
        COUNT(DISTINCT c.id)  AS car_count,
        COUNT(DISTINCT f.id)  AS fuel_count,
        COUNT(DISTINCT s.id)  AS svc_count
      FROM users u
      LEFT JOIN cars           c ON c.user_id = u.id
      LEFT JOIN fuel_entries   f ON f.user_id = u.id
      LEFT JOIN service_entries s ON s.user_id = u.id
      WHERE u.is_admin = FALSE
      GROUP BY u.id
      ORDER BY u.created_at ASC
    `);
    res.json(result.rows);
  } catch (err) {
    console.error('Admin get users error:', err.message);
    res.status(500).json({ error: 'Failed to fetch users' });
  }
});


// ============================================================
//  POST /api/admin/users
//  Create a new user with a pre-set password (no email verify)
// ============================================================
router.post('/users', async (req, res) => {
  const db = req.app.locals.db;
  const { email, password } = req.body;

  if (!email || !password)
    return res.status(400).json({ error: 'Email and password are required' });
  if (password.length < 6)
    return res.status(400).json({ error: 'Password must be at least 6 characters' });

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email))
    return res.status(400).json({ error: 'Please enter a valid email address' });

  try {
    const existing = await db.query(
      'SELECT id FROM users WHERE email = $1', [email.toLowerCase()]
    );
    if (existing.rows.length > 0)
      return res.status(400).json({ error: 'A user with this email already exists' });

    const passwordHash = await bcrypt.hash(password, 10);

    const result = await db.query(
      `INSERT INTO users (email, password_hash, status, is_admin, created_at)
       VALUES ($1, $2, 'verified', FALSE, NOW()) RETURNING id, email, status, created_at`,
      [email.toLowerCase(), passwordHash]
    );

    res.status(201).json({ message: `User ${email} created successfully`, user: result.rows[0] });
    await logAudit(req, { action: 'ADMIN_USER_CREATED', category: 'ADMIN', source: 'admin', targetName: email, detail: 'New user account created by admin' });

  } catch (err) {
    console.error('Admin create user error:', err.message);
    res.status(500).json({ error: 'Failed to create user' });
  }
});


// ============================================================
//  PATCH /api/admin/users/:id/password
//  Reset any user's password (admin sets it directly)
// ============================================================
router.patch('/users/:id/password', async (req, res) => {
  const db = req.app.locals.db;
  const { id } = req.params;
  const { password } = req.body;

  if (!password)
    return res.status(400).json({ error: 'New password is required' });
  if (password.length < 6)
    return res.status(400).json({ error: 'Password must be at least 6 characters' });

  try {
    const check = await db.query(
      'SELECT id, email FROM users WHERE id = $1 AND is_admin = FALSE', [id]
    );
    if (check.rows.length === 0)
      return res.status(404).json({ error: 'User not found' });

    const passwordHash = await bcrypt.hash(password, 10);

    await db.query(
      `UPDATE users
       SET password_hash = $1, reset_token = NULL, reset_token_expires = NULL
       WHERE id = $2`,
      [passwordHash, id]
    );

    res.json({ message: `Password updated for ${check.rows[0].email}` });
    await logAudit(req, { action: 'ADMIN_PASSWORD_RESET', category: 'ADMIN', source: 'admin', targetId: id, targetName: check.rows[0].email, detail: 'Password reset by admin' });

  } catch (err) {
    console.error('Admin reset password error:', err.message);
    res.status(500).json({ error: 'Failed to reset password' });
  }
});


// ============================================================
//  DELETE /api/admin/users/:id/records
//  Delete all fuel + service + car records for a user
//  but keep the user account itself
// ============================================================
router.delete('/users/:id/records', async (req, res) => {
  const db = req.app.locals.db;
  const { id } = req.params;

  try {
    const check = await db.query(
      'SELECT id, email FROM users WHERE id = $1 AND is_admin = FALSE', [id]
    );
    if (check.rows.length === 0)
      return res.status(404).json({ error: 'User not found' });

    // Deleting cars cascades to fuel_entries + service_entries
    await db.query('DELETE FROM cars WHERE user_id = $1', [id]);

    res.json({ message: `All records deleted for ${check.rows[0].email}` });
    await logAudit(req, { action: 'ADMIN_RECORDS_CLEARED', category: 'ADMIN', source: 'admin', targetId: id, targetName: check.rows[0].email, detail: 'All cars and entries cleared by admin' });

  } catch (err) {
    console.error('Admin delete records error:', err.message);
    res.status(500).json({ error: 'Failed to delete records' });
  }
});


// ============================================================
//  DELETE /api/admin/users/:id
//  Completely delete a user and ALL their data
// ============================================================
router.delete('/users/:id', async (req, res) => {
  const db = req.app.locals.db;
  const { id } = req.params;

  try {
    const check = await db.query(
      'SELECT id, email FROM users WHERE id = $1 AND is_admin = FALSE', [id]
    );
    if (check.rows.length === 0)
      return res.status(404).json({ error: 'User not found' });

    const email = check.rows[0].email;

    // Cars cascade → fuel_entries + service_entries
    await db.query('DELETE FROM cars WHERE user_id = $1', [id]);
    await db.query('DELETE FROM users WHERE id = $1', [id]);

    res.json({ message: `User ${email} and all their data deleted` });
    await logAudit(req, { action: 'ADMIN_USER_DELETED', category: 'ADMIN', source: 'admin', targetId: id, targetName: email, detail: 'User and all data permanently deleted by admin' });

  } catch (err) {
    console.error('Admin delete user error:', err.message);
    res.status(500).json({ error: 'Failed to delete user' });
  }
});


// ============================================================
//  GET /api/admin/users/:id/cars
//  Returns all cars belonging to a specific user (for dropdown)
// ============================================================
router.get('/users/:id/cars', async (req, res) => {
  const db = req.app.locals.db;
  const { id } = req.params;

  try {
    const check = await db.query(
      'SELECT id FROM users WHERE id = $1 AND is_admin = FALSE', [id]
    );
    if (check.rows.length === 0)
      return res.status(404).json({ error: 'User not found' });

    const result = await db.query(
      `SELECT id, name, country, fuel_type, purchased, active
       FROM cars WHERE user_id = $1 ORDER BY created_at ASC`,
      [id]
    );
    res.json(result.rows);

  } catch (err) {
    console.error('Admin get user cars error:', err.message);
    res.status(500).json({ error: 'Failed to fetch cars' });
  }
});


// ============================================================
//  GET /api/admin/users/:id/export?carId=xxx
//  Returns fuel entries + service entries for download
//  carId = 'all' returns entries across all cars (with car name column)
// ============================================================
router.get('/users/:id/export', async (req, res) => {
  const db    = req.app.locals.db;
  const { id }   = req.params;
  const { carId } = req.query;

  if (!carId)
    return res.status(400).json({ error: 'carId query param is required' });

  try {
    const check = await db.query(
      'SELECT id, email FROM users WHERE id = $1 AND is_admin = FALSE', [id]
    );
    if (check.rows.length === 0)
      return res.status(404).json({ error: 'User not found' });

    const isAll = carId === 'all';
    const carFilter = isAll ? '' : 'AND f.car_id = $2';
    const svcFilter = isAll ? '' : 'AND s.car_id = $2';
    const params    = isAll ? [id] : [id, carId];

    // ── Fuel entries ─────────────────────────────────────────
    const fuelResult = await db.query(`
      SELECT
        c.name        AS car_name,
        c.country,
        c.fuel_type,
        f.entry_date  AS date,
        f.odometer_km AS odometer,
        f.fuel_qty    AS fuel,
        f.price_per_unit AS price,
        f.distance_km AS distance,
        f.mileage,
        f.amount,
        f.place
      FROM fuel_entries f
      JOIN cars c ON c.id = f.car_id
      WHERE f.user_id = $1 ${carFilter}
      ORDER BY c.name, f.entry_date ASC
    `, params);

    // ── Service entries ───────────────────────────────────────
    const svcResult = await db.query(`
      SELECT
        c.name        AS car_name,
        s.service_date AS date,
        s.odometer_km  AS odometer,
        s.amount,
        s.remarks
      FROM service_entries s
      JOIN cars c ON c.id = s.car_id
      WHERE s.user_id = $1 ${svcFilter}
      ORDER BY c.name, s.service_date ASC
    `, params);

    res.json({
      email:          check.rows[0].email,
      fuelEntries:    fuelResult.rows,
      serviceEntries: svcResult.rows,
    });

  } catch (err) {
    console.error('Admin export error:', err.message);
    res.status(500).json({ error: 'Failed to export data' });
  }
});


module.exports = router;


// ============================================================
//  GET /api/admin/errors?page=1&limit=50&status=500
//  List error logs — newest first, paginated
// ============================================================
router.get('/errors', async (req, res) => {
  const db = req.app.locals.db;
  const page   = Math.max(1, parseInt(req.query.page)  || 1);
  const limit  = Math.min(100, parseInt(req.query.limit) || 50);
  const offset = (page - 1) * limit;
  const status = req.query.status ? parseInt(req.query.status) : null;

  try {
    const where  = status ? 'WHERE e.status_code = $3' : '';
    const params = status ? [limit, offset, status] : [limit, offset];

    const result = await db.query(`
      SELECT
        e.id, e.timestamp, e.ip_address, e.method, e.path,
        e.status_code, e.error_type, e.message, e.stack,
        e.request_body, e.source,
        u.email AS user_email
      FROM error_logs e
      LEFT JOIN users u ON u.id = e.user_id
      ${where}
      ORDER BY e.timestamp DESC
      LIMIT $1 OFFSET $2
    `, params);

    const countRes = await db.query(
      `SELECT COUNT(*) FROM error_logs ${status ? 'WHERE status_code = $1' : ''}`,
      status ? [status] : []
    );

    res.json({
      errors: result.rows,
      total:  parseInt(countRes.rows[0].count),
      page,
      limit,
    });
  } catch (err) {
    console.error('Admin get errors:', err.message);
    res.status(500).json({ error: 'Failed to fetch error logs' });
  }
});


// ============================================================
//  DELETE /api/admin/errors/all
//  Clear all error logs
// ============================================================
router.delete('/errors/all', async (req, res) => {
  const db = req.app.locals.db;
  try {
    const result = await db.query('DELETE FROM error_logs RETURNING id');
    res.json({ message: `Cleared ${result.rowCount} error log entries` });
  } catch (err) {
    console.error('Admin clear errors:', err.message);
    res.status(500).json({ error: 'Failed to clear error logs' });
  }
});


// ============================================================
//  DELETE /api/admin/errors/:id
//  Delete a single error log entry
// ============================================================
router.delete('/errors/:id', async (req, res) => {
  const db = req.app.locals.db;
  try {
    await db.query('DELETE FROM error_logs WHERE id = $1', [req.params.id]);
    res.json({ message: 'Error log entry deleted' });
  } catch (err) {
    console.error('Admin delete error:', err.message);
    res.status(500).json({ error: 'Failed to delete error log entry' });
  }
});


// ============================================================
//  GET /api/admin/audit
//  Paginated audit trail — newest first
//  Optional filters: ?category=AUTH&status=FAILURE&userId=xxx&page=1&limit=50
// ============================================================
router.get('/audit', async (req, res) => {
  const db = req.app.locals.db;
  const page     = Math.max(1, parseInt(req.query.page)  || 1);
  const limit    = Math.min(100, parseInt(req.query.limit) || 50);
  const offset   = (page - 1) * limit;
  const category = req.query.category || null;
  const status   = req.query.status   || null;
  const userId   = req.query.userId   || null;
  const search   = req.query.search   || null;

  try {
    const conditions = [];
    const params     = [];

    if (category) { params.push(category);       conditions.push(`a.category = $${params.length}`); }
    if (status)   { params.push(status);          conditions.push(`a.status = $${params.length}`); }
    if (userId)   { params.push(parseInt(userId)); conditions.push(`a.user_id = $${params.length}`); }
    if (search)   { params.push(`%${search}%`);   conditions.push(`(a.user_email ILIKE $${params.length} OR a.action ILIKE $${params.length} OR a.detail ILIKE $${params.length})`); }

    const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : '';

    const countRes = await db.query(
      `SELECT COUNT(*) FROM audit_trail a ${where}`, params
    );

    params.push(limit);
    params.push(offset);

    const result = await db.query(
      `SELECT
        a.id, a.timestamp, a.user_id, a.user_email, a.ip_address,
        a.action, a.category, a.status, a.target_id, a.target_name,
        a.detail, a.source
       FROM audit_trail a
       ${where}
       ORDER BY a.timestamp DESC
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );

    res.json({
      audit: result.rows,
      total: parseInt(countRes.rows[0].count),
      page,
      limit,
    });

  } catch (err) {
    console.error('Admin get audit error:', err.message);
    res.status(500).json({ error: 'Failed to fetch audit trail' });
  }
});


// ============================================================
//  DELETE /api/admin/audit/all
//  Clear all audit trail entries
// ============================================================
router.delete('/audit/all', async (req, res) => {
  const db = req.app.locals.db;
  try {
    const result = await db.query('DELETE FROM audit_trail RETURNING id');
    await logAudit(req, { action: 'ADMIN_AUDIT_CLEARED', category: 'ADMIN', source: 'admin', detail: `Cleared ${result.rowCount} audit trail entries` });
    res.json({ message: `Cleared ${result.rowCount} audit trail entries` });
  } catch (err) {
    console.error('Admin clear audit error:', err.message);
    res.status(500).json({ error: 'Failed to clear audit trail' });
  }
});
