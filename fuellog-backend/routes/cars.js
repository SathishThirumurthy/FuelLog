// ============================================================
//  FuelLog Backend — routes/cars.js
// ============================================================

const express          = require('express');
const { logError }     = require('../middleware/errorLogger');
const { logAudit }     = require('../middleware/auditLogger');
const router           = express.Router();


// GET /api/cars
router.get('/', async (req, res) => {
  const db = req.app.locals.db;
  const userId = req.user.userId;
  try {
    const result = await db.query(
      `SELECT id, name, country, fuel_type, purchased, sold, note, reg, active, created_at
       FROM cars WHERE user_id = $1 ORDER BY created_at ASC`, [userId]
    );
    res.json(result.rows);
  } catch (err) {
    await logError(req, { type: 'DBError', message: err.message, stack: err.stack, status: 500 });
    res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
});


// POST /api/cars
router.post('/', async (req, res) => {
  const db = req.app.locals.db;
  const userId = req.user.userId;
  const { id, name, country, fuel_type, purchased, sold, note, reg, active } = req.body;

  if (!id || !name || !country)
    return res.status(400).json({ error: 'id, name and country are required' });

  const carFuelType = fuel_type === 'electric' ? 'electric' : 'gas';

  try {
    if (active) await db.query('UPDATE cars SET active = FALSE WHERE user_id = $1', [userId]);

    const result = await db.query(
      `INSERT INTO cars (id, name, country, fuel_type, purchased, sold, note, reg, active, user_id, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,NOW()) RETURNING *`,
      [id, name, country, carFuelType, purchased||null, sold||null, note||'', reg||'', active||false, userId]
    );

    await logAudit(req, {
      action: 'CAR_ADDED', category: 'CAR',
      targetId: id, targetName: name,
      detail: `${country === 'US' ? '🇺🇸' : '🇮🇳'} ${carFuelType === 'electric' ? 'Electric' : 'Gas'} car added`,
    });
    res.status(201).json(result.rows[0]);

  } catch (err) {
    if (err.code === '23505') return res.status(400).json({ error: 'A car with this ID already exists' });
    await logError(req, { type: 'DBError', message: err.message, stack: err.stack, status: 500 });
    res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
});


// PATCH /api/cars/:id
router.patch('/:id', async (req, res) => {
  const db = req.app.locals.db;
  const userId = req.user.userId;
  const carId  = req.params.id;
  const { name, country, fuel_type, purchased, sold, note, reg, active } = req.body;

  try {
    const check = await db.query('SELECT id, name FROM cars WHERE id=$1 AND user_id=$2', [carId, userId]);
    if (check.rows.length === 0) return res.status(404).json({ error: 'Car not found' });

    if (active) await db.query('UPDATE cars SET active = FALSE WHERE user_id = $1', [userId]);

    const result = await db.query(
      `UPDATE cars SET
        name=COALESCE($1,name), country=COALESCE($2,country), fuel_type=COALESCE($3,fuel_type),
        purchased=COALESCE($4,purchased), sold=COALESCE($5,sold),
        note=COALESCE($6,note), reg=COALESCE($7,reg), active=COALESCE($8,active)
       WHERE id=$9 AND user_id=$10 RETURNING *`,
      [name, country, fuel_type||null, purchased||null, sold||null, note, reg, active, carId, userId]
    );

    await logAudit(req, {
      action: 'CAR_UPDATED', category: 'CAR',
      targetId: carId, targetName: name || check.rows[0].name,
      detail: 'Car details updated',
    });
    res.json(result.rows[0]);

  } catch (err) {
    await logError(req, { type: 'DBError', message: err.message, stack: err.stack, status: 500 });
    res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
});


// DELETE /api/cars/:id
router.delete('/:id', async (req, res) => {
  const db = req.app.locals.db;
  const userId = req.user.userId;
  const carId  = req.params.id;

  try {
    const check = await db.query('SELECT id, name FROM cars WHERE id=$1 AND user_id=$2', [carId, userId]);
    if (check.rows.length === 0) return res.status(404).json({ error: 'Car not found' });

    const carName = check.rows[0].name;
    await db.query('DELETE FROM cars WHERE id=$1 AND user_id=$2', [carId, userId]);

    await logAudit(req, {
      action: 'CAR_DELETED', category: 'CAR',
      targetId: carId, targetName: carName,
      detail: 'Car and all its fuel and service records deleted',
    });
    res.json({ message: 'Car and all its records deleted successfully' });

  } catch (err) {
    await logError(req, { type: 'DBError', message: err.message, stack: err.stack, status: 500 });
    res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
});


// PATCH /api/cars/:id/setactive
router.patch('/:id/setactive', async (req, res) => {
  const db = req.app.locals.db;
  const userId = req.user.userId;
  const carId  = req.params.id;

  try {
    const check = await db.query('SELECT id, name FROM cars WHERE id=$1 AND user_id=$2', [carId, userId]);
    if (check.rows.length === 0) return res.status(404).json({ error: 'Car not found' });

    await db.query('UPDATE cars SET active = FALSE WHERE user_id = $1', [userId]);
    const result = await db.query(
      `UPDATE cars SET active = TRUE WHERE id=$1 AND user_id=$2 RETURNING *`, [carId, userId]
    );

    await logAudit(req, {
      action: 'CAR_SET_ACTIVE', category: 'CAR',
      targetId: carId, targetName: result.rows[0].name,
      detail: 'Car set as active vehicle',
    });
    res.json({ message: `${result.rows[0].name} set as active car`, car: result.rows[0] });

  } catch (err) {
    await logError(req, { type: 'DBError', message: err.message, stack: err.stack, status: 500 });
    res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
});


router.get('/test', (req, res) => res.json({ message: 'Cars route working ✅', user: req.user }));
module.exports = router;
