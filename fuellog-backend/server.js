// ============================================================
//  FuelLog Backend — server.js
// ============================================================

const express    = require('express');
const cors       = require('cors');
const dotenv     = require('dotenv');
const helmet     = require('helmet');
const { rateLimit } = require('express-rate-limit');
const { Pool }   = require('pg');

dotenv.config();

const app  = express();
const PORT = process.env.PORT || 3001;

// ── PostgreSQL connection pool ───────────────────────────────
// Hosted (Render + Supabase): set DATABASE_URL. Local dev: DB_* variables.
// Note: do not put ?sslmode=... in DATABASE_URL — SSL is configured below.
let pool;
if (process.env.DATABASE_URL) {
  const connectionString = process.env.DATABASE_URL
    .replace(/([?&])sslmode=[^&]*&?/, '$1')
    .replace(/[?&]$/, '');
  pool = new Pool({
    connectionString,
    ssl: { rejectUnauthorized: false },
    max: 5,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
  });
} else {
  pool = new Pool({
    host:     process.env.DB_HOST,
    port:     process.env.DB_PORT,
    database: process.env.DB_NAME,
    user:     process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    max:      10,
    idleTimeoutMillis: 30000,
  });
}

pool.connect((err, client, release) => {
  if (err) {
    console.error('❌ Database connection failed:', err.message);
  } else {
    console.log('✅ Connected to PostgreSQL database');
    release();
  }
});

app.locals.db = pool;

// ── Security: Helmet ─────────────────────────────────────────
app.use(helmet());

// ── Security: CORS ───────────────────────────────────────────
app.use(cors({
  origin:      (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/+$/, ''),
  credentials: true,
}));

// ── Security: Body size limit ─────────────────────────────────
app.use(express.json({ limit: '10kb' }));

// ── Trust proxy (for correct IP behind Railway/Render/nginx) ─
app.set('trust proxy', 1);

// ── Security: Rate limiting ───────────────────────────────────
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, max: 20,
  message: { error: 'Too many attempts. Please try again in 15 minutes.' },
  standardHeaders: true, legacyHeaders: false,
});

const adminLoginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, max: 10,
  message: { error: 'Too many admin login attempts. Please try again in 15 minutes.' },
  standardHeaders: true, legacyHeaders: false,
});

const apiLimiter = rateLimit({
  windowMs: 60 * 1000, max: 200,
  message: { error: 'Too many requests. Please slow down.' },
  standardHeaders: true, legacyHeaders: false,
});

// Client error reports — limited to prevent abuse
const clientErrorLimiter = rateLimit({
  windowMs: 60 * 1000, max: 30,
  message: { error: 'Too many error reports.' },
  standardHeaders: true, legacyHeaders: false,
});

app.use('/api/', apiLimiter);
app.use('/api/auth/login',           authLimiter);
app.use('/api/auth/signup',          authLimiter);
app.use('/api/auth/forgot-password', authLimiter);
app.use('/api/auth/reset-password',  authLimiter);
app.use('/api/admin/login',          adminLoginLimiter);
app.use('/api/errors/client',        clientErrorLimiter);

// ── Routes ───────────────────────────────────────────────────
const authMiddleware  = require('./middleware/auth');
const adminMiddleware = require('./middleware/adminAuth');
const { logError }    = require('./middleware/errorLogger');

const authRoutes      = require('./routes/auth');
const carsRoutes      = require('./routes/cars');
const fuelRoutes      = require('./routes/fuel');
const serviceRoutes   = require('./routes/service');
const reportsRoutes   = require('./routes/reports');
const adminRoutes     = require('./routes/admin');
const errorRoutes     = require('./routes/errors');

// Public routes
app.use('/api/auth',   authRoutes);
app.use('/api/errors', errorRoutes);   // client error reporting (public)

// Admin routes — login is public, all others require adminAuth
app.use('/api/admin', (req, res, next) => {
  if (req.method === 'POST' && req.path === '/login') return next();
  return adminMiddleware(req, res, next);
}, adminRoutes);

// Protected routes
app.use('/api/cars',    authMiddleware, carsRoutes);
app.use('/api/fuel',    authMiddleware, fuelRoutes);
app.use('/api/service', authMiddleware, serviceRoutes);
app.use('/api/reports', authMiddleware, reportsRoutes);

// ── Health check ─────────────────────────────────────────────
app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT NOW()');
    res.json({
      status: 'ok', message: '✅ FuelLog API is running',
      database: 'connected', time: new Date().toISOString(),
    });
  } catch (err) {
    res.status(500).json({ status: 'error', message: '❌ Database not connected' });
  }
});

// ── 404 Handler ──────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// ── Global Error Handler ─────────────────────────────────────
// Logs to DB, never exposes internals to client
app.use(async (err, req, res, next) => {
  await logError(req, {
    type:    err.name || 'UnhandledError',
    message: err.message,
    stack:   err.stack,
    status:  err.status || 500,
  });
  res.status(err.status || 500).json({ error: 'Something went wrong. Please try again.' });
});

// ── Start ─────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`🚀 FuelLog API running on http://localhost:${PORT}`);
  console.log(`📋 Health check: http://localhost:${PORT}/api/health`);
});
