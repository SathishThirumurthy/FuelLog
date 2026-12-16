// ============================================================
//  FuelLog Backend — routes/fuel.js
// ============================================================

const express          = require('express');
const { logError }     = require('../middleware/errorLogger');
const { logAudit }     = require('../middleware/auditLogger');
const router           = express.Router();


// GET /api/fuel/:carId
router.get('/:carId', async (req, res) => {
  const db = req.app.locals.db;
  const userId = req.user.userId;
  const carId  = req.params.carId;

  try {
    const carCheck = await db.query('SELECT id FROM cars WHERE id=$1 AND user_id=$2', [carId, userId]);
    if (carCheck.rows.length === 0) return res.status(404).json({ error: 'Car not found' });

    const result = await db.query(
      `SELECT id, car_id, entry_date AS date, odometer_km AS km, fuel_qty AS fuel,
              price_per_unit AS price, distance_km AS total_km, mileage, amount, place, created_at
       FROM fuel_entries WHERE car_id=$1 AND user_id=$2
       ORDER BY entry_date ASC, created_at ASC`,
      [carId, userId]
    );
    res.json(result.rows);
  } catch (err) {
    await logError(req, { type: 'DBError', message: err.message, stack: err.stack, status: 500 });
    res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
});


// POST /api/fuel
router.post('/', async (req, res) => {
  const db = req.app.locals.db;
  const userId = req.user.userId;
  const { id, car_id, date, km, fuel, price, total_km, mileage, amount, place } = req.body;

  if (!car_id || !date || !km || !fuel)
    return res.status(400).json({ error: 'car_id, date, km and fuel are required' });

  try {
    const carCheck = await db.query('SELECT id, name FROM cars WHERE id=$1 AND user_id=$2', [car_id, userId]);
    if (carCheck.rows.length === 0) return res.status(404).json({ error: 'Car not found' });

    const carName = carCheck.rows[0].name;
    const result  = await db.query(
      `INSERT INTO fuel_entries
        (id, car_id, entry_date, odometer_km, fuel_qty, price_per_unit,
         distance_km, mileage, amount, place, user_id, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,NOW())
       RETURNING id, car_id, entry_date AS date, odometer_km AS km, fuel_qty AS fuel,
                 price_per_unit AS price, distance_km AS total_km, mileage, amount, place`,
      [id||('e'+Date.now()), car_id, date, km, fuel, price||0, total_km||null, mileage||null, amount||null, place||'', userId]
    );

    await logAudit(req, {
      action: 'FUEL_ENTRY_ADDED', category: 'FUEL',
      targetId: car_id, targetName: carName,
      detail: `${fuel} units @ ${date}${place ? ' — ' + place : ''}`,
    });
    res.status(201).json(result.rows[0]);

  } catch (err) {
    await logError(req, { type: 'DBError', message: err.message, stack: err.stack, status: 500 });
    res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
});


// PATCH /api/fuel/:id
router.patch('/:id', async (req, res) => {
  const db = req.app.locals.db;
  const userId  = req.user.userId;
  const entryId = req.params.id;
  const { date, km, fuel, price, total_km, mileage, amount, place } = req.body;

  try {
    const check = await db.query(
      `SELECT f.id, c.name AS car_name FROM fuel_entries f
       JOIN cars c ON c.id = f.car_id
       WHERE f.id=$1 AND f.user_id=$2`, [entryId, userId]
    );
    if (check.rows.length === 0) return res.status(404).json({ error: 'Fuel entry not found' });

    const result = await db.query(
      `UPDATE fuel_entries SET
        entry_date=COALESCE($1,entry_date), odometer_km=COALESCE($2,odometer_km),
        fuel_qty=COALESCE($3,fuel_qty), price_per_unit=COALESCE($4,price_per_unit),
        distance_km=COALESCE($5,distance_km), mileage=COALESCE($6,mileage),
        amount=COALESCE($7,amount), place=COALESCE($8,place)
       WHERE id=$9 AND user_id=$10
       RETURNING id, car_id, entry_date AS date, odometer_km AS km, fuel_qty AS fuel,
                 price_per_unit AS price, distance_km AS total_km, mileage, amount, place`,
      [date||null, km||null, fuel||null, price||null, total_km||null, mileage||null, amount||null, place||null, entryId, userId]
    );

    await logAudit(req, {
      action: 'FUEL_ENTRY_UPDATED', category: 'FUEL',
      targetId: entryId, targetName: check.rows[0].car_name,
      detail: `Fuel entry updated${date ? ' — ' + date : ''}`,
    });
    res.json(result.rows[0]);

  } catch (err) {
    await logError(req, { type: 'DBError', message: err.message, stack: err.stack, status: 500 });
    res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
});


// DELETE /api/fuel/:id
router.delete('/:id', async (req, res) => {
  const db = req.app.locals.db;
  const userId  = req.user.userId;
  const entryId = req.params.id;

  try {
    const check = await db.query(
      `SELECT f.id, c.name AS car_name FROM fuel_entries f
       JOIN cars c ON c.id = f.car_id
       WHERE f.id=$1 AND f.user_id=$2`, [entryId, userId]
    );
    if (check.rows.length === 0) return res.status(404).json({ error: 'Fuel entry not found' });

    await db.query('DELETE FROM fuel_entries WHERE id=$1 AND user_id=$2', [entryId, userId]);

    await logAudit(req, {
      action: 'FUEL_ENTRY_DELETED', category: 'FUEL',
      targetId: entryId, targetName: check.rows[0].car_name,
      detail: 'Fuel entry deleted',
    });
    res.json({ message: 'Fuel entry deleted successfully' });

  } catch (err) {
    await logError(req, { type: 'DBError', message: err.message, stack: err.stack, status: 500 });
    res.status(500).json({ error: 'Something went wrong. Please try again.' });
  }
});


router.get('/test', (req, res) => res.json({ message: 'Fuel route working ✅', user: req.user }));
module.exports = router;
