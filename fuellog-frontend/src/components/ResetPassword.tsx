// ============================================================
//  FuelLog Frontend — src/components/ResetPassword.tsx
//  Shown when user arrives via the ?reset=TOKEN link in email
// ============================================================

import { useState } from 'react';
import { API_BASE } from '../config';

interface Props {
  token: string;
  onSuccess: () => void;
}

export default function ResetPassword({ token, onSuccess }: Props) {
  const [password,  setPassword]  = useState('');
  const [confirm,   setConfirm]   = useState('');
  const [loading,   setLoading]   = useState(false);
  const [error,     setError]     = useState('');
  const [done,      setDone]      = useState(false);

  async function handleReset() {
    if (!password || !confirm) {
      setError('Please fill in both fields');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const res = await fetch(`${API_BASE}/auth/reset-password`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ token, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to reset password. Please try again.');
        return;
      }
      setDone(true);
      // Redirect to login after 2 seconds
      setTimeout(() => {
        window.history.replaceState({}, document.title, '/');
        onSuccess();
      }, 2000);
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
        <p className="login-tagline">Choose a New Password</p>

        {done ? (
          <div style={{
            background: 'rgba(34,197,94,.1)',
            border: '1px solid rgba(34,197,94,.3)',
            borderRadius: 10, padding: '16px 18px',
            color: '#22c55e', fontSize: '.88rem', lineHeight: 1.6,
            textAlign: 'center',
          }}>
            ✅ Password reset successfully! Redirecting to login…
          </div>
        ) : (
          <>
            {error && <div className="login-error"><span>⚠</span> {error}</div>}

            <div className="form-group" style={{ marginBottom: 14 }}>
              <label htmlFor="rp-pass">New Password</label>
              <input
                id="rp-pass"
                type="password"
                placeholder="At least 6 characters"
                value={password}
                onChange={e => { setPassword(e.target.value); setError(''); }}
                disabled={loading}
              />
            </div>

            <div className="form-group" style={{ marginBottom: 16 }}>
              <label htmlFor="rp-confirm">Confirm Password</label>
              <input
                id="rp-confirm"
                type="password"
                placeholder="Re-enter your new password"
                value={confirm}
                onChange={e => { setConfirm(e.target.value); setError(''); }}
                onKeyDown={e => e.key === 'Enter' && handleReset()}
                disabled={loading}
              />
            </div>

            <button
              className="btn-login"
              onClick={handleReset}
              disabled={loading}
              style={{ opacity: loading ? 0.7 : 1 }}
            >
              {loading ? 'Resetting...' : 'Reset Password →'}
            </button>
          </>
        )}

        <div className="login-footer">FuelLog © 2025</div>
      </div>
    </div>
  );
}
