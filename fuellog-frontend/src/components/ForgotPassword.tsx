// ============================================================
//  FuelLog Frontend — src/components/ForgotPassword.tsx
// ============================================================

import { useState } from 'react';
import { API_BASE } from '../config';

interface Props {
  onBack: () => void;
}

export default function ForgotPassword({ onBack }: Props) {
  const [email,   setEmail]   = useState('');
  const [loading, setLoading] = useState(false);
  const [sent,    setSent]    = useState(false);
  const [error,   setError]   = useState('');

  async function handleSubmit() {
    if (!email.trim()) {
      setError('Please enter your email address');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE}/auth/forgot-password`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ email: email.trim().toLowerCase() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Something went wrong. Please try again.');
        return;
      }
      setSent(true);
    } catch {
      setError('Cannot connect to server. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-page" data-theme="dark">
      <div className="blob blob-1" />
      <div className="blob blob-2" />

      <div className="login-card">
        <div className="login-logo-wrap">
          <span className="login-logo-icon">⛽</span>
          <div className="login-logo">Fuel<span>Log</span></div>
        </div>
        <p className="login-tagline">Reset Your Password</p>

        {sent ? (
          <div style={{
            background: 'rgba(34,197,94,.1)',
            border: '1px solid rgba(34,197,94,.3)',
            borderRadius: 10, padding: '16px 18px',
            color: '#22c55e', fontSize: '.88rem', lineHeight: 1.6,
            marginBottom: 20, textAlign: 'center',
          }}>
            ✅ If an account exists for <strong>{email}</strong>,
            a password reset link has been sent. Please check your inbox
            (and spam folder).
          </div>
        ) : (
          <>
            <p style={{ color: 'var(--text2)', fontSize: '.84rem', marginBottom: 18, lineHeight: 1.5 }}>
              Enter your registered email address and we'll send you a link to reset your password.
            </p>

            {error && (
              <div className="login-error"><span>⚠</span> {error}</div>
            )}

            <div className="form-group" style={{ marginBottom: 16 }}>
              <label htmlFor="fp-email">Email Address</label>
              <input
                id="fp-email"
                type="email"
                placeholder="Enter your email"
                value={email}
                onChange={e => { setEmail(e.target.value); setError(''); }}
                onKeyDown={e => e.key === 'Enter' && handleSubmit()}
                disabled={loading}
              />
            </div>

            <button
              className="btn-login"
              onClick={handleSubmit}
              disabled={loading}
              style={{ opacity: loading ? 0.7 : 1 }}
            >
              {loading ? 'Sending...' : 'Send Reset Link →'}
            </button>
          </>
        )}

        <div style={{ textAlign: 'center', marginTop: 18, fontSize: '.84rem', color: 'var(--text2)' }}>
          <span
            onClick={onBack}
            style={{ color: 'var(--accent)', cursor: 'pointer', fontWeight: 600 }}
          >
            ← Back to Sign In
          </span>
        </div>

        <div className="login-footer">FuelLog © 2025</div>
      </div>
    </div>
  );
}
