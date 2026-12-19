// ============================================================
//  FuelLog — Admin Login Page
//  Accessible only at /admin
// ============================================================

import { useState, useRef, useEffect } from 'react';
import { API_BASE } from '../config';

interface Props {
  onLogin: (token: string) => void;
}

export default function AdminLogin({ onLogin }: Props) {
  const [email,    setEmail]    = useState('admin');
  const [password, setPassword] = useState('');
  const [error,    setError]    = useState('');
  const [loading,  setLoading]  = useState(false);
  const [shake,    setShake]    = useState(false);

  useEffect(() => {
    if (shake) {
      const t = setTimeout(() => setShake(false), 400);
      return () => clearTimeout(t);
    }
  }, [shake]);

  async function doLogin() {
    if (!password) { setError('Password is required'); setShake(true); return; }
    setLoading(true); setError('');
    try {
      const res  = await fetch(`${API_BASE}/admin/login`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ email: email.trim().toLowerCase(), password }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error || 'Login failed'); setShake(true); return; }
      onLogin(data.token);
    } catch {
      setError('Cannot connect to server');
      setShake(true);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-page" data-theme="dark">
      <div className="blob blob-1" /><div className="blob blob-2" />
      <div className={`login-card${shake ? ' shake' : ''}`}>
        <div className="login-logo-wrap">
          <span className="login-logo-icon">🛡</span>
          <div className="login-logo">Fuel<span>Log</span></div>
        </div>
        <p className="login-tagline" style={{ color: '#f0a500' }}>Admin Portal</p>

        {error && <div className="login-error"><span>⚠</span> {error}</div>}

        <div className="form-group" style={{ marginBottom: 14 }}>
          <label>Username</label>
          <input type="text" value={email}
            onChange={e => { setEmail(e.target.value); setError(''); }}
            onKeyDown={e => e.key === 'Enter' && doLogin()}
            disabled={loading} />
        </div>
        <div className="form-group" style={{ marginBottom: 20 }}>
          <label>Password</label>
          <input type="password" placeholder="Admin password"
            value={password}
            onChange={e => { setPassword(e.target.value); setError(''); }}
            onKeyDown={e => e.key === 'Enter' && doLogin()}
            disabled={loading} />
        </div>

        <button className="btn-login" onClick={doLogin}
          disabled={loading} style={{ opacity: loading ? 0.7 : 1 }}>
          {loading ? 'Signing in...' : '🛡 Admin Sign In →'}
        </button>

        <div className="login-footer" style={{ marginTop: 24 }}>
          FuelLog Admin · Restricted Access
        </div>
      </div>
    </div>
  );
}
