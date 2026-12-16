// ============================================================
//  FuelLog Backend — routes/service.js
// ============================================================

const express          = require('express');
const { logError }     = require('../middleware/errorLogger');
const { logAudit }     = require('../middleware/auditLogger');
const router           = express.Router();


// GET /api/service/:carId
router.get('/:carId', async (req, res) => {
  const db = req.app.locals.db;
  const userId = req.user.userId;
  const carId  = req.params.carId;

  try {
    const carCheck = await db.query('SELECT id FROM cars WHERE id=$1 AND user_id=$2', [carId, userId]);
    if (carCheck.rows.length === 0) return res.status(404).json({ error: 'Car not found' });

    const result = await db.query(
      `SELECT id, car_id, service_date AS date, odometer_km AS km, amount, remarks, created_at
       FROM service_entries WHERE car_id=$1 AND user_id=$2
       ORDER BY service_date ASC, created_at ASC`,
      [carId, userId]
    );
    res.json(result.rows);
  } catch (err) {
    await logError(req, { type: 'DBError', message: err.message, stack: err.stack, status: 500 });
    res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
});


// POST /api/service
router.post('/', async (req, res) => {
  const db = req.app.locals.db;
  const userId = req.user.userId;
  const { id, car_id, date, km, amount, remarks } = req.body;

  if (!car_id || !date) return res.status(400).json({ error: 'car_id and date are required' });

  try {
    const carCheck = await db.query('SELECT id, name FROM cars WHERE id=$1 AND user_id=$2', [car_id, userId]);
    if (carCheck.rows.length === 0) return res.status(404).json({ error: 'Car not found' });

    const carName = carCheck.rows[0].name;
    const result  = await db.query(
      `INSERT INTO service_entries (id, car_id, service_date, odometer_km, amount, remarks, user_id, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,NOW())
       RETURNING id, car_id, service_date AS date, odometer_km AS km, amount, remarks`,
      [id||('s'+Date.now()), car_id, date, km||null, amount||null, remarks||'', userId]
    );

    await logAudit(req, {
      action: 'SERVICE_ENTRY_ADDED', category: 'SERVICE',
      targetId: car_id, targetName: carName,
      detail: `Service on ${date}${remarks ? ' — ' + remarks.slice(0, 80) : ''}`,
    });
    res.status(201).json(result.rows[0]);

  } catch (err) {
    await logError(req, { type: 'DBError', message: err.message, stack: err.stack, status: 500 });
    res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
});


// PATCH /api/service/:id
router.patch('/:id', async (req, res) => {
  const db = req.app.locals.db;
  const userId  = req.user.userId;
  const entryId = req.params.id;
  const { date, km, amount, remarks } = req.body;

  try {
    const check = await db.query(
      `SELECT s.id, c.name AS car_name FROM service_entries s
       JOIN cars c ON c.id = s.car_id
       WHERE s.id=$1 AND s.user_id=$2`, [entryId, userId]
    );
    if (check.rows.length === 0) return res.status(404).json({ error: 'Service entry not found' });

    const result = await db.query(
      `UPDATE service_entries SET
        service_date=COALESCE($1,service_date), odometer_km=COALESCE($2,odometer_km),
        amount=COALESCE($3,amount), remarks=COALESCE($4,remarks)
       WHERE id=$5 AND user_id=$6
       RETURNING id, car_id, service_date AS date, odometer_km AS km, amount, remarks`,
      [date||null, km||null, amount||null, remarks||null, entryId, userId]
    );

    await logAudit(req, {
      action: 'SERVICE_ENTRY_UPDATED', category: 'SERVICE',
      targetId: entryId, targetName: check.rows[0].car_name,
      detail: 'Service entry updated',
    });
    res.json(result.rows[0]);

  } catch (err) {
    await logError(req, { type: 'DBError', message: err.message, stack: err.stack, status: 500 });
    res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
});


// DELETE /api/service/:id
router.delete('/:id', async (req, res) => {
  const db = req.app.locals.db;
  const userId  = req.user.userId;
  const entryId = req.params.id;

  try {
    const check = await db.query(
      `SELECT s.id, c.name AS car_name FROM service_entries s
       JOIN cars c ON c.id = s.car_id
       WHERE s.id=$1 AND s.user_id=$2`, [entryId, userId]
    );
    if (check.rows.length === 0) return res.status(404).json({ error: 'Service entry not found' });

    await db.query('DELETE FROM service_entries WHERE id=$1 AND user_id=$2', [entryId, userId]);

    await logAudit(req, {
      action: 'SERVICE_ENTRY_DELETED', category: 'SERVICE',
      targetId: entryId, targetName: check.rows[0].car_name,
      detail: 'Service entry deleted',
    });
    res.json({ message: 'Service entry deleted successfully' });

  } catch (err) {
    await logError(req, { type: 'DBError', message: err.message, stack: err.stack, status: 500 });
    res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
});


router.get('/test', (req, res) => res.json({ message: 'Service route working ✅', user: req.user }));
module.exports = router;
