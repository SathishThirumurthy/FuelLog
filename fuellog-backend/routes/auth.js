// ============================================================
//  FuelLog Backend — routes/auth.js
// ============================================================

const express        = require('express');
const router         = express.Router();
const bcrypt         = require('bcrypt');
const jwt            = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const { logError }   = require('../middleware/errorLogger');
const { logAudit }   = require('../middleware/auditLogger');


// ── Email via Brevo HTTP API ─────────────────────────────────
// Free hosts (e.g. Render) block SMTP ports, so we send over HTTPS instead.
// Env vars: BREVO_API_KEY, MAIL_FROM (a sender address verified in Brevo)
async function sendMail({ to, subject, html }) {
  const apiKey = process.env.BREVO_API_KEY;
  const from   = process.env.MAIL_FROM;
  if (!apiKey || !from) throw new Error('Email not configured: set BREVO_API_KEY and MAIL_FROM');

  const res = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': apiKey, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({
      sender: { name: 'FuelLog', email: from },
      to: [{ email: to }],
      subject,
      htmlContent: html,
    }),
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    throw new Error(`Brevo API error ${res.status}: ${detail.slice(0, 300)}`);
  }
}

async function sendVerificationEmail(email, token) {
  const verifyUrl = `${process.env.FRONTEND_URL}/verify?token=${token}`;
  await sendMail({
    to: email,
    subject: 'FuelLog — Verify Your Email Address',
    html: `<div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:32px;background:#f9f9f9;border-radius:12px;">
      <h2 style="color:#f0a500;">⛽ FuelLog</h2>
      <h3 style="color:#1a1d2e;">Verify Your Email Address</h3>
      <p style="color:#5a6080;line-height:1.6;">Thank you for signing up! Click the button below to verify your email.</p>
      <a href="${verifyUrl}" style="display:inline-block;margin:24px 0;padding:12px 28px;background:#f0a500;color:#000;font-weight:bold;text-decoration:none;border-radius:8px;font-size:16px;">✅ Verify My Email</a>
      <p style="color:#9ca3c0;font-size:12px;">If you did not sign up for FuelLog, you can ignore this email.</p>
    </div>`,
  });
}

async function sendPasswordResetEmail(email, token) {
  const resetUrl = `${process.env.FRONTEND_URL}/?reset=${token}`;
  await sendMail({
    to: email,
    subject: 'FuelLog — Reset Your Password',
    html: `<div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:32px;background:#f9f9f9;border-radius:12px;">
      <h2 style="color:#f0a500;">⛽ FuelLog</h2>
      <h3 style="color:#1a1d2e;">Reset Your Password</h3>
      <p style="color:#5a6080;line-height:1.6;">Click the button below to choose a new password. This link expires in <strong>1 hour</strong>.</p>
      <a href="${resetUrl}" style="display:inline-block;margin:24px 0;padding:12px 28px;background:#f0a500;color:#000;font-weight:bold;text-decoration:none;border-radius:8px;font-size:16px;">🔑 Reset My Password</a>
      <p style="color:#9ca3c0;font-size:12px;">If you did not request a password reset, you can safely ignore this email.</p>
    </div>`,
  });
}


// ── POST /api/auth/signup ─────────────────────────────────────
router.post('/signup', async (req, res) => {
  const db = req.app.locals.db;
  const { email, password } = req.body;

  if (!email || !password) return res.status(400).json({ error: 'Email and password are required' });
  if (password.length < 6)  return res.status(400).json({ error: 'Password must be at least 6 characters' });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'Please enter a valid email address' });

  try {
    const existing = await db.query('SELECT id, status FROM users WHERE email = $1', [email.toLowerCase()]);
    if (existing.rows.length > 0) {
      await logAudit(req, { action: 'SIGNUP_FAILED', category: 'AUTH', status: 'FAILURE', userEmail: email.toLowerCase(), detail: 'Email already exists' });
      if (existing.rows[0].status === 'pending')
        return res.status(400).json({ error: 'This email is already registered but not verified. Please check your inbox.' });
      return res.status(400).json({ error: 'An account with this email already exists' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const verifyToken  = uuidv4();
    await db.query(
      `INSERT INTO users (email, password_hash, status, verify_token, created_at) VALUES ($1,$2,'pending',$3,NOW())`,
      [email.toLowerCase(), passwordHash, verifyToken]
    );
    await sendVerificationEmail(email.toLowerCase(), verifyToken);

    await logAudit(req, { action: 'SIGNUP', category: 'AUTH', userEmail: email.toLowerCase(), detail: 'Account created, verification email sent' });
    res.status(201).json({ message: 'Account created! Please check your email to verify your account.' });

  } catch (err) {
    await logError(req, { type: 'AuthError', message: err.message, stack: err.stack, status: 500 });
    res.status(500).json({ error: 'Signup failed. Please try again.' });
  }
});


// ── GET /api/auth/verify ──────────────────────────────────────
router.get('/verify', async (req, res) => {
  const db = req.app.locals.db;
  const { token } = req.query;
  if (!token) return res.status(400).json({ error: 'Verification token is missing' });

  try {
    const result = await db.query('SELECT id, email, status FROM users WHERE verify_token = $1', [token]);
    if (result.rows.length === 0) {
      return res.status(400).json({ error: 'Invalid or expired verification link' });
    }

    const user = result.rows[0];
    if (user.status === 'verified') return res.status(200).json({ message: 'Email already verified. Please log in.' });

    await db.query(`UPDATE users SET status='verified', verify_token=NULL WHERE id=$1`, [user.id]);
    await logAudit(req, { action: 'EMAIL_VERIFIED', category: 'AUTH', userId: user.id, userEmail: user.email, detail: 'Email address verified successfully' });
    res.status(200).json({ message: 'Email verified successfully! You can now log in.' });

  } catch (err) {
    await logError(req, { type: 'AuthError', message: err.message, stack: err.stack, status: 500 });
    res.status(500).json({ error: 'Verification failed. Please try again.' });
  }
});


// ── POST /api/auth/login ──────────────────────────────────────
router.post('/login', async (req, res) => {
  const db = req.app.locals.db;
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email and password are required' });

  try {
    const result = await db.query('SELECT * FROM users WHERE email = $1', [email.toLowerCase()]);
    if (result.rows.length === 0) {
      await logAudit(req, { action: 'LOGIN_FAILED', category: 'AUTH', status: 'FAILURE', userEmail: email.toLowerCase(), detail: 'Email not found' });
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const user = result.rows[0];
    if (user.status === 'pending') {
      await logAudit(req, { action: 'LOGIN_FAILED', category: 'AUTH', status: 'FAILURE', userId: user.id, userEmail: user.email, detail: 'Account not verified' });
      return res.status(401).json({ error: 'Please verify your email before logging in. Check your inbox.' });
    }

    const passwordMatch = await bcrypt.compare(password, user.password_hash);
    if (!passwordMatch) {
      await logAudit(req, { action: 'LOGIN_FAILED', category: 'AUTH', status: 'FAILURE', userId: user.id, userEmail: user.email, detail: 'Wrong password' });
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    await db.query('UPDATE users SET last_login = NOW() WHERE id = $1', [user.id]);
    const token = jwt.sign({ userId: user.id, email: user.email }, process.env.JWT_SECRET, { expiresIn: '7d' });

    await logAudit(req, { action: 'LOGIN_SUCCESS', category: 'AUTH', userId: user.id, userEmail: user.email, detail: 'User logged in successfully' });
    res.status(200).json({ message: 'Login successful', token, user: { id: user.id, email: user.email } });

  } catch (err) {
    await logError(req, { type: 'AuthError', message: err.message, stack: err.stack, status: 500 });
    res.status(500).json({ error: 'Login failed. Please try again.' });
  }
});


// ── POST /api/auth/resend ─────────────────────────────────────
router.post('/resend', async (req, res) => {
  const db = req.app.locals.db;
  const { email } = req.body;
  if (!email) return res.status(400).json({ error: 'Email is required' });

  try {
    const result = await db.query('SELECT id, status FROM users WHERE email = $1', [email.toLowerCase()]);
    if (result.rows.length === 0) return res.status(404).json({ error: 'No account found with this email' });

    const user = result.rows[0];
    if (user.status === 'verified') return res.status(400).json({ error: 'This account is already verified. Please log in.' });

    const newToken = uuidv4();
    await db.query('UPDATE users SET verify_token = $1 WHERE id = $2', [newToken, user.id]);
    await sendVerificationEmail(email.toLowerCase(), newToken);

    await logAudit(req, { action: 'VERIFICATION_RESENT', category: 'AUTH', userId: user.id, userEmail: user.email, detail: 'Verification email resent' });
    res.status(200).json({ message: 'Verification email resent. Please check your inbox.' });

  } catch (err) {
    await logError(req, { type: 'AuthError', message: err.message, stack: err.stack, status: 500 });
    res.status(500).json({ error: 'Failed to resend email. Please try again.' });
  }
});


// ── POST /api/auth/forgot-password ───────────────────────────
router.post('/forgot-password', async (req, res) => {
  const db = req.app.locals.db;
  const { email } = req.body;
  if (!email) return res.status(400).json({ error: 'Email is required' });

  try {
    const result = await db.query('SELECT id, status FROM users WHERE email = $1', [email.toLowerCase()]);
    if (result.rows.length === 0) {
      return res.status(200).json({ message: 'If an account with that email exists, a reset link has been sent.' });
    }

    const user         = result.rows[0];
    const resetToken   = uuidv4();
    const resetExpires = new Date(Date.now() + 60 * 60 * 1000);
    await db.query('UPDATE users SET reset_token=$1, reset_token_expires=$2 WHERE id=$3', [resetToken, resetExpires, user.id]);
    await sendPasswordResetEmail(email.toLowerCase(), resetToken);

    await logAudit(req, { action: 'PASSWORD_RESET_REQUESTED', category: 'AUTH', userId: user.id, userEmail: user.email, detail: 'Password reset email sent' });
    res.status(200).json({ message: 'If an account with that email exists, a reset link has been sent.' });

  } catch (err) {
    await logError(req, { type: 'AuthError', message: err.message, stack: err.stack, status: 500 });
    res.status(500).json({ error: 'Failed to process request. Please try again.' });
  }
});


// ── POST /api/auth/reset-password ────────────────────────────
router.post('/reset-password', async (req, res) => {
  const db = req.app.locals.db;
  const { token, password } = req.body;

  if (!token || !password)  return res.status(400).json({ error: 'Token and new password are required' });
  if (password.length < 6)  return res.status(400).json({ error: 'Password must be at least 6 characters' });

  try {
    const result = await db.query(
      `SELECT id, email FROM users WHERE reset_token=$1 AND reset_token_expires>NOW()`, [token]
    );
    if (result.rows.length === 0)
      return res.status(400).json({ error: 'This reset link is invalid or has expired. Please request a new one.' });

    const user         = result.rows[0];
    const passwordHash = await bcrypt.hash(password, 10);
    await db.query(
      `UPDATE users SET password_hash=$1, reset_token=NULL, reset_token_expires=NULL WHERE id=$2`,
      [passwordHash, user.id]
    );

    await logAudit(req, { action: 'PASSWORD_RESET_COMPLETED', category: 'AUTH', userId: user.id, userEmail: user.email, detail: 'Password reset successfully via email link' });
    res.status(200).json({ message: 'Password reset successfully! You can now log in.' });

  } catch (err) {
    await logError(req, { type: 'AuthError', message: err.message, stack: err.stack, status: 500 });
    res.status(500).json({ error: 'Failed to reset password. Please try again.' });
  }
});


router.get('/test', (req, res) => res.json({ message: 'Auth route working ✅' }));
module.exports = router;
