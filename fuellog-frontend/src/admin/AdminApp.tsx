// ============================================================
//  FuelLog — AdminApp root
//  Rendered when URL pathname is /admin (case-insensitive)
// ============================================================

import { useState } from 'react';
import AdminLogin     from './AdminLogin';
import AdminDashboard from './AdminDashboard';

const TOKEN_KEY = 'fl_admin_token';

export default function AdminApp() {
  const [token, setToken] = useState<string | null>(
    () => localStorage.getItem(TOKEN_KEY)
  );

  function handleLogin(t: string) {
    localStorage.setItem(TOKEN_KEY, t);
    setToken(t);
  }

  function handleLogout() {
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
  }

  if (!token) return <AdminLogin onLogin={handleLogin} />;
  return <AdminDashboard token={token} onLogout={handleLogout} />;
}
