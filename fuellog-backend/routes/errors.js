// ============================================================
//  FuelLog Backend — routes/errors.js
//  Public endpoint — receives client-side (React) error reports
//  Called by ErrorBoundary and api.ts on unhandled errors
// ============================================================

const express           = require('express');
const router            = express.Router();
const { logError, getClientIP } = require('../middleware/errorLogger');


// ============================================================
//  POST /api/errors/client
//  Receives a client-side crash report from ErrorBoundary or api.ts
//  Public — no JWT required (the user may not even be logged in)
// ============================================================
router.post('/client', async (req, res) => {
  const { message, stack, url, userId } = req.body;

  if (!message) {
    return res.status(400).json({ error: 'message is required' });
  }

  // Build a minimal req-like object (real req has no user on public route)
  const fakeReq = {
    app:    req.app,
    method: 'CLIENT',
    path:   url || 'unknown',
    url:    url || 'unknown',
    body:   {},
    user:   userId ? { userId } : null,
    headers: req.headers,
    socket:  req.socket,
    ip:      req.ip,
  };

  await logError(fakeReq, {
    type:    'ClientError',
    message: String(message).slice(0, 1000),
    stack:   stack ? String(stack).slice(0, 5000) : null,
    status:  0,     // 0 = client-side, not an HTTP status
    source:  'client',
  });

  // Always return 200 — we don't want the ErrorBoundary's fetch to fail
  res.status(200).json({ logged: true });
});


module.exports = router;
