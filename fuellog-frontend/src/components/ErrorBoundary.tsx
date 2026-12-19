// ============================================================
//  FuelLog — ErrorBoundary.tsx
//  Catches any unhandled React rendering crash.
//  Shows a user-friendly message and logs the error to the DB.
// ============================================================

import React from 'react';
import { API_BASE } from '../config';

interface Props   { children: React.ReactNode; }
interface State   { hasError: boolean; errorId: string | null; }

export default class ErrorBoundary extends React.Component<Props, State> {

  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, errorId: null };
  }

  static getDerivedStateFromError(): State {
    return { hasError: true, errorId: null };
  }

  async componentDidCatch(error: Error, info: React.ErrorInfo) {
    const errorId = `ERR-${Date.now()}`;
    this.setState({ errorId });

    // Grab user_id from localStorage token (best effort)
    let userId: string | null = null;
    try {
      const token = localStorage.getItem('fl_token');
      if (token) {
        const payload = JSON.parse(atob(token.split('.')[1]));
        userId = payload?.userId ?? null;
      }
    } catch { /* ignore */ }

    // Send the crash report to the backend
    try {
      await fetch(`${API_BASE}/errors/client`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message:  `[ErrorBoundary] ${error.name}: ${error.message}`,
          stack:    `${error.stack}\n\nComponent Stack:\n${info.componentStack}`,
          url:      window.location.href,
          userId,
        }),
      });
    } catch {
      // If the report itself fails, don't crash again
      console.error('ErrorBoundary: failed to send crash report');
    }

    console.error('[ErrorBoundary] Caught crash:', error, info);
  }

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <div style={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#1a1d2e',
        color: '#e5e7eb',
        fontFamily: 'Calibri, Arial, sans-serif',
        padding: '24px',
        textAlign: 'center',
      }}>
        {/* Logo */}
        <div style={{ fontSize: '3rem', marginBottom: 12 }}>⛽</div>
        <div style={{
          fontFamily: 'Syne, sans-serif',
          fontWeight: 800,
          fontSize: '1.8rem',
          color: '#f0a500',
          marginBottom: 6,
        }}>
          FuelLog
        </div>

        {/* Error message */}
        <div style={{
          background: 'rgba(239,68,68,.12)',
          border: '1px solid rgba(239,68,68,.3)',
          borderRadius: 12,
          padding: '24px 32px',
          maxWidth: 520,
          marginTop: 24,
          marginBottom: 24,
        }}>
          <div style={{ fontSize: '1.5rem', marginBottom: 10 }}>⚠️</div>
          <div style={{
            fontWeight: 700,
            fontSize: '1.1rem',
            marginBottom: 10,
            color: '#fca5a5',
          }}>
            FuelLog has encountered an unexpected error
          </div>
          <div style={{
            fontSize: '.88rem',
            color: '#9ca3af',
            lineHeight: 1.7,
          }}>
            The error has been automatically logged and will be reviewed
            by the administrator. Your data is safe and has not been affected.
            <br /><br />
            Please try reloading the page. If the problem continues,
            kindly contact the administrator.
          </div>
          {this.state.errorId && (
            <div style={{
              marginTop: 14,
              fontSize: '.75rem',
              color: '#6b7280',
              fontFamily: 'Courier New, monospace',
            }}>
              Reference: {this.state.errorId}
            </div>
          )}
        </div>

        {/* Actions */}
        <div style={{ display: 'flex', gap: 12 }}>
          <button
            onClick={() => window.location.reload()}
            style={{
              background: '#f0a500',
              color: '#000',
              border: 'none',
              borderRadius: 8,
              padding: '10px 24px',
              fontWeight: 700,
              fontSize: '.9rem',
              cursor: 'pointer',
            }}
          >
            🔄 Reload Page
          </button>
          <button
            onClick={() => {
              localStorage.removeItem('fl_token');
              window.location.reload();
            }}
            style={{
              background: 'transparent',
              color: '#9ca3af',
              border: '1px solid #374151',
              borderRadius: 8,
              padding: '10px 24px',
              fontSize: '.9rem',
              cursor: 'pointer',
            }}
          >
            Sign Out & Reload
          </button>
        </div>

        <div style={{ marginTop: 32, fontSize: '.75rem', color: '#4b5563' }}>
          FuelLog © 2025 · Error has been logged for administrator review
        </div>
      </div>
    );
  }
}
