// ============================================================
//  FuelLog — Admin Dashboard  (v7 — with Audit Trail tab)
// ============================================================

import { useState, useEffect, useCallback } from 'react';
import * as XLSX from 'xlsx';
import { API_BASE } from '../config';

// ── Types ─────────────────────────────────────────────────────

interface User {
  id: string; email: string; status: string;
  created_at: string; last_login: string | null;
  car_count: number; fuel_count: number; svc_count: number;
}

interface CarOption {
  id: string; name: string; country: string; fuel_type: string; active: boolean;
}

interface ErrorLog {
  id: number; timestamp: string; user_email: string | null;
  ip_address: string | null; method: string | null; path: string | null;
  status_code: number | null; error_type: string | null;
  message: string | null; stack: string | null;
  request_body: string | null; source: string;
}

interface AuditEntry {
  id: number; timestamp: string;
  user_id: number | null; user_email: string | null;
  ip_address: string | null;
  action: string; category: string; status: string;
  target_id: string | null; target_name: string | null;
  detail: string | null; source: string;
}

interface Props { token: string; onLogout: () => void; }

type Modal =
  | { type: 'create' }
  | { type: 'resetPwd'; user: User }
  | { type: 'deleteRecords'; user: User }
  | { type: 'deleteUser'; user: User }
  | { type: 'download'; user: User }
  | null;

type Tab = 'users' | 'errors' | 'audit';

const API = `${API_BASE}/admin`;

// ── Shared toast hook ─────────────────────────────────────────
function useToast() {
  const [toast, setToast] = useState({ msg: '', err: false, show: false });
  const show = (msg: string, err = false) => {
    setToast({ msg, err, show: true });
    setTimeout(() => setToast(t => ({ ...t, show: false })), 3500);
  };
  const ToastEl = toast.show ? (
    <div style={{
      position: 'fixed', bottom: 24, left: '50%', transform: 'translateX(-50%)',
      background: toast.err ? 'var(--red)' : '#22c55e',
      color: '#fff', padding: '10px 22px', borderRadius: 9,
      fontWeight: 600, fontSize: '.88rem', zIndex: 9999,
      boxShadow: '0 4px 20px rgba(0,0,0,.3)',
    }}>
      {toast.msg}
    </div>
  ) : null;
  return { showToast: show, ToastEl };
}

// ── Shared helpers ────────────────────────────────────────────
function fmt(dt: string | null) {
  if (!dt) return '—';
  return new Date(dt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}
function fmtTime(ts: string) {
  return new Date(ts).toLocaleString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  });
}

// ============================================================
//  Main AdminDashboard
// ============================================================
export default function AdminDashboard({ token, onLogout }: Props) {
  const [users,     setUsers]     = useState<User[]>([]);
  const [loading,   setLoading]   = useState(true);
  const [modal,     setModal]     = useState<Modal>(null);
  const [activeTab, setActiveTab] = useState<Tab>('users');
  const { showToast, ToastEl }    = useToast();

  const headers = { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` };

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API}/users`, { headers });
      if (res.status === 401 || res.status === 403) { onLogout(); return; }
      setUsers(await res.json());
    } catch { showToast('Failed to load users', true); }
    finally { setLoading(false); }
  }, [token]);

  useEffect(() => { loadUsers(); }, [loadUsers]);

  const tabs: { key: Tab; label: string }[] = [
    { key: 'users',  label: '👥 Users' },
    { key: 'errors', label: '⚠ Error Logs' },
    { key: 'audit',  label: '📋 Audit Trail' },
  ];

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)', color: 'var(--text)' }} data-theme="dark">

      {/* ── Header ── */}
      <header style={{
        background: 'var(--surface)', borderBottom: '1px solid var(--border)',
        padding: '0 24px', height: 56, display: 'flex',
        alignItems: 'center', justifyContent: 'space-between',
      }}>
        <div style={{ fontFamily: 'Syne,sans-serif', fontWeight: 800, fontSize: '1.1rem' }}>
          ⛽ Fuel<span style={{ color: 'var(--accent)' }}>Log</span>
          <span style={{ marginLeft: 10, fontSize: '.7rem', background: 'rgba(240,165,0,.15)', color: 'var(--accent)', padding: '2px 8px', borderRadius: 4 }}>
            ADMIN
          </span>
        </div>

        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          {/* Tab toggle */}
          <div style={{ display: 'flex', gap: 4, background: 'var(--bg)', borderRadius: 8, padding: 3 }}>
            {tabs.map(t => (
              <button key={t.key} onClick={() => setActiveTab(t.key)} style={{
                background: activeTab === t.key ? 'var(--accent)' : 'transparent',
                color:      activeTab === t.key ? '#000' : 'var(--text2)',
                border: 'none', borderRadius: 6, padding: '5px 13px',
                fontWeight: 700, fontSize: '.76rem', cursor: 'pointer',
              }}>
                {t.label}
              </button>
            ))}
          </div>

          <span style={{ fontSize: '.8rem', color: 'var(--text2)' }}>
            {users.length} user{users.length !== 1 ? 's' : ''}
          </span>

          {activeTab === 'users' && (
            <button onClick={() => setModal({ type: 'create' })} style={{
              background: 'var(--accent)', color: '#000', border: 'none',
              borderRadius: 7, padding: '6px 14px', fontWeight: 700,
              fontSize: '.82rem', cursor: 'pointer',
            }}>
              ＋ Create User
            </button>
          )}

          <button className="btn-logout" onClick={onLogout}>⏻ Logout</button>
        </div>
      </header>

      {/* ── Main ── */}
      <main style={{ padding: '28px 24px', maxWidth: 1300, margin: '0 auto' }}>
        {activeTab === 'errors' ? (
          <ErrorLogsPanel token={token} />
        ) : activeTab === 'audit' ? (
          <AuditPanel token={token} />
        ) : (
          <div style={{ background: 'var(--surface)', borderRadius: 12, border: '1px solid var(--border)', overflow: 'hidden' }}>
            {loading ? (
              <div style={{ padding: 48, textAlign: 'center', color: 'var(--text2)' }}>Loading users…</div>
            ) : users.length === 0 ? (
              <div style={{ padding: 48, textAlign: 'center', color: 'var(--text2)' }}>No users yet</div>
            ) : (
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '.84rem' }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border)' }}>
                    {['Email', 'Status', 'Created', 'Last Login', 'Cars', 'Fuel', 'Svc', 'Actions'].map(h => (
                      <th key={h} style={{ padding: '11px 14px', textAlign: 'left', color: 'var(--text2)', fontWeight: 600, fontSize: '.76rem', letterSpacing: '.04em', textTransform: 'uppercase' }}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {users.map((u, i) => (
                    <tr key={u.id} style={{ borderBottom: i < users.length - 1 ? '1px solid var(--border)' : 'none' }}>
                      <td style={{ padding: '11px 14px', fontWeight: 500 }}>{u.email}</td>
                      <td style={{ padding: '11px 14px' }}>
                        <span style={{ fontSize: '.72rem', fontWeight: 600, padding: '2px 8px', borderRadius: 4, background: u.status === 'verified' ? 'rgba(34,197,94,.15)' : 'rgba(251,146,60,.15)', color: u.status === 'verified' ? '#22c55e' : '#fb923c' }}>
                          {u.status === 'verified' ? '✓ Verified' : '⏳ Pending'}
                        </span>
                      </td>
                      <td style={{ padding: '11px 14px', color: 'var(--text2)' }}>{fmt(u.created_at)}</td>
                      <td style={{ padding: '11px 14px', color: 'var(--text2)' }}>{fmt(u.last_login)}</td>
                      <td style={{ padding: '11px 14px', textAlign: 'center' }}>{u.car_count}</td>
                      <td style={{ padding: '11px 14px', textAlign: 'center' }}>{u.fuel_count}</td>
                      <td style={{ padding: '11px 14px', textAlign: 'center' }}>{u.svc_count}</td>
                      <td style={{ padding: '11px 14px' }}>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          <ActionBtn label="📥 Download" color="var(--green)" onClick={() => setModal({ type: 'download', user: u })} />
                          <ActionBtn label="🔑 Reset Pwd" color="var(--blue)" onClick={() => setModal({ type: 'resetPwd', user: u })} />
                          <ActionBtn label="🗂 Clear Records" color="var(--accent)" onClick={() => setModal({ type: 'deleteRecords', user: u })} />
                          <ActionBtn label="🗑 Delete" color="var(--red)" onClick={() => setModal({ type: 'deleteUser', user: u })} />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </main>

      {ToastEl}

      {/* ── Modals ── */}
      {modal?.type === 'create' && (
        <CreateUserModal headers={headers} onDone={() => { setModal(null); loadUsers(); }} onClose={() => setModal(null)} showToast={showToast} />
      )}
      {modal?.type === 'resetPwd' && (
        <ResetPwdModal user={modal.user} headers={headers} onDone={() => { setModal(null); showToast(`✅ Password reset for ${modal.user.email}`); }} onClose={() => setModal(null)} showToast={showToast} />
      )}
      {modal?.type === 'deleteRecords' && (
        <ConfirmModal title="Clear All Records?" body={<>Delete all cars and entries for <strong>{modal.user.email}</strong>? Their account will remain.</>} confirmLabel="🗂 Clear Records" confirmColor="var(--accent)"
          onConfirm={async () => {
            const u = modal.user; setModal(null);
            const res = await fetch(`${API}/users/${u.id}/records`, { method: 'DELETE', headers });
            const d   = await res.json();
            showToast(res.ok ? `✅ ${d.message}` : `❌ ${d.error}`, !res.ok);
            loadUsers();
          }}
          onClose={() => setModal(null)} />
      )}
      {modal?.type === 'deleteUser' && (
        <ConfirmModal title="Delete User?" body={<>Permanently delete <strong>{modal.user.email}</strong> and <strong style={{ color: 'var(--red)' }}>all their data</strong>? This cannot be undone.</>} confirmLabel="🗑 Delete User" confirmColor="var(--red)"
          onConfirm={async () => {
            const u = modal.user; setModal(null);
            const res = await fetch(`${API}/users/${u.id}`, { method: 'DELETE', headers });
            const d   = await res.json();
            showToast(res.ok ? `✅ ${d.message}` : `❌ ${d.error}`, !res.ok);
            loadUsers();
          }}
          onClose={() => setModal(null)} />
      )}
      {modal?.type === 'download' && (
        <DownloadModal user={modal.user} headers={headers} onClose={() => setModal(null)} showToast={showToast} />
      )}
    </div>
  );
}

// ============================================================
//  Audit Trail Panel
// ============================================================
function AuditPanel({ token }: { token: string }) {
  const [entries,  setEntries]  = useState<AuditEntry[]>([]);
  const [total,    setTotal]    = useState(0);
  const [page,     setPage]     = useState(1);
  const [loading,  setLoading]  = useState(true);
  const [category, setCategory] = useState('');
  const [status,   setStatus]   = useState('');
  const [search,   setSearch]   = useState('');
  const { showToast, ToastEl }  = useToast();
  const limit = 50;

  const headers = { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` };

  const CATS = ['ALL', 'AUTH', 'CAR', 'FUEL', 'SERVICE', 'ADMIN'];

  const catColor: Record<string, string> = {
    AUTH: '#3b82f6', CAR: '#f0a500', FUEL: '#22c55e',
    SERVICE: '#a855f7', ADMIN: '#ef4444',
  };
  const catBg: Record<string, string> = {
    AUTH: 'rgba(59,130,246,.15)', CAR: 'rgba(240,165,0,.15)',
    FUEL: 'rgba(34,197,94,.15)', SERVICE: 'rgba(168,85,247,.15)',
    ADMIN: 'rgba(239,68,68,.15)',
  };

  const loadEntries = useCallback(async (p = 1) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(p), limit: String(limit) });
      if (category && category !== 'ALL') params.set('category', category);
      if (status   && status   !== 'ALL') params.set('status',   status);
      if (search)                          params.set('search',   search);
      const res  = await fetch(`${API}/audit?${params}`, { headers });
      const data = await res.json();
      setEntries(data.audit || []);
      setTotal(data.total || 0);
      setPage(p);
    } catch { showToast('Failed to load audit trail', true); }
    finally { setLoading(false); }
  }, [token, category, status, search]);

  useEffect(() => { loadEntries(1); }, [category, status]);
  useEffect(() => {
    loadEntries(1);
    const interval = setInterval(() => loadEntries(page), 60000);
    return () => clearInterval(interval);
  }, []);

  function exportCSV() {
    if (!entries.length) return;
    const rows = entries.map(e => [
      fmtTime(e.timestamp), e.user_email||'', e.ip_address||'',
      e.category, e.action, e.status, e.source,
      e.target_name||'', e.detail||'',
    ]);
    const header = ['Timestamp','User','IP','Category','Action','Status','Source','Target','Detail'];
    const csv    = [header, ...rows].map(r => r.map(c => `"${String(c).replace(/"/g,'""')}"`).join(',')).join('\n');
    const a      = document.createElement('a');
    a.href       = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download   = `fuellog_audit_${new Date().toISOString().slice(0,10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async function clearAll() {
    if (!confirm('Clear ALL audit trail entries? This cannot be undone.')) return;
    const res  = await fetch(`${API}/audit/all`, { method: 'DELETE', headers });
    const data = await res.json();
    showToast(res.ok ? `✅ ${data.message}` : `❌ ${data.error}`, !res.ok);
    if (res.ok) loadEntries(1);
  }

  return (
    <div>
      {/* Filter bar */}
      <div style={{ display: 'flex', gap: 10, marginBottom: 14, flexWrap: 'wrap', alignItems: 'center' }}>
        {/* Category pills */}
        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
          {CATS.map(c => (
            <button key={c} onClick={() => setCategory(c === 'ALL' ? '' : c)} style={{
              background:  (category === c || (!category && c === 'ALL')) ? (catBg[c] || 'rgba(240,165,0,.15)') : 'transparent',
              color:       (category === c || (!category && c === 'ALL')) ? (catColor[c] || 'var(--accent)')   : 'var(--text2)',
              border:      `1px solid ${catColor[c] || 'var(--border)'}`,
              borderRadius: 6, padding: '4px 10px', fontSize: '.74rem',
              fontWeight: 600, cursor: 'pointer',
            }}>
              {c}
            </button>
          ))}
        </div>

        {/* Status filter */}
        <select value={status} onChange={e => setStatus(e.target.value)} style={{ fontSize: '.78rem', padding: '4px 8px', borderRadius: 6 }}>
          <option value="">All Status</option>
          <option value="SUCCESS">✅ Success</option>
          <option value="FAILURE">❌ Failure</option>
        </select>

        {/* Search */}
        <input
          type="text" placeholder="Search email / action / detail…"
          value={search} onChange={e => setSearch(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && loadEntries(1)}
          style={{ fontSize: '.78rem', padding: '4px 10px', borderRadius: 6, minWidth: 200 }}
        />
        <button className="btn-secondary" onClick={() => loadEntries(1)} style={{ padding: '4px 12px', fontSize: '.78rem' }}>
          🔍
        </button>

        {/* Right actions */}
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
          <span style={{ fontSize: '.78rem', color: 'var(--text2)', lineHeight: '28px' }}>
            {total} records
          </span>
          <button className="btn-secondary" onClick={exportCSV} disabled={!entries.length} style={{ padding: '4px 12px', fontSize: '.78rem' }}>
            ⬇ CSV
          </button>
          <button className="btn-secondary" onClick={() => loadEntries(page)} style={{ padding: '4px 12px', fontSize: '.78rem' }}>
            🔄
          </button>
          <button className="btn-secondary" onClick={clearAll} style={{ padding: '4px 12px', fontSize: '.78rem', color: 'var(--red)', borderColor: 'rgba(239,68,68,.3)' }}>
            🗑 Clear All
          </button>
        </div>
      </div>

      {/* Table */}
      <div style={{ background: 'var(--surface)', borderRadius: 10, border: '1px solid var(--border)', overflow: 'hidden' }}>
        {loading ? (
          <div style={{ padding: 40, textAlign: 'center', color: 'var(--text2)' }}>Loading…</div>
        ) : entries.length === 0 ? (
          <div style={{ padding: 40, textAlign: 'center', color: 'var(--text2)' }}>
            📋 No audit events yet
          </div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '.81rem' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border)' }}>
                {['Timestamp', 'User', 'IP', 'Category', 'Action', 'Status', 'Source', 'Target', 'Detail'].map(h => (
                  <th key={h} style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--text2)', fontWeight: 600, fontSize: '.71rem', textTransform: 'uppercase', letterSpacing: '.04em' }}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {entries.map((e, i) => (
                <tr key={e.id} style={{ borderBottom: i < entries.length - 1 ? '1px solid var(--border)' : 'none' }}>
                  <td style={{ padding: '8px 12px', color: 'var(--text2)', whiteSpace: 'nowrap', fontSize: '.76rem' }}>
                    {fmtTime(e.timestamp)}
                  </td>
                  <td style={{ padding: '8px 12px', maxWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={e.user_email||''}>
                    {e.user_email || '—'}
                  </td>
                  <td style={{ padding: '8px 12px', fontFamily: 'monospace', fontSize: '.74rem', color: 'var(--text2)' }}>
                    {e.ip_address || '—'}
                  </td>
                  <td style={{ padding: '8px 12px' }}>
                    <span style={{ fontSize: '.7rem', fontWeight: 700, padding: '2px 7px', borderRadius: 4, background: catBg[e.category] || 'rgba(156,163,175,.15)', color: catColor[e.category] || 'var(--text2)' }}>
                      {e.category}
                    </span>
                  </td>
                  <td style={{ padding: '8px 12px', fontFamily: 'monospace', fontSize: '.74rem', color: 'var(--text)' }}>
                    {e.action}
                  </td>
                  <td style={{ padding: '8px 12px' }}>
                    <span style={{ fontSize: '.7rem', fontWeight: 700, color: e.status === 'SUCCESS' ? '#22c55e' : '#ef4444' }}>
                      {e.status === 'SUCCESS' ? '✅' : '❌'} {e.status}
                    </span>
                  </td>
                  <td style={{ padding: '8px 12px' }}>
                    <span style={{ fontSize: '.7rem', padding: '2px 6px', borderRadius: 4, background: e.source === 'admin' ? 'rgba(239,68,68,.12)' : 'rgba(59,130,246,.12)', color: e.source === 'admin' ? '#ef4444' : '#3b82f6', fontWeight: 600 }}>
                      {e.source}
                    </span>
                  </td>
                  <td style={{ padding: '8px 12px', maxWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'var(--text2)' }} title={e.target_name||''}>
                    {e.target_name || '—'}
                  </td>
                  <td style={{ padding: '8px 12px', maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'var(--text2)' }} title={e.detail||''}>
                    {e.detail || '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Pagination */}
      {total > limit && (
        <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginTop: 16 }}>
          <button className="btn-secondary" onClick={() => loadEntries(page - 1)} disabled={page === 1} style={{ padding: '5px 12px', fontSize: '.78rem' }}>← Prev</button>
          <span style={{ lineHeight: '30px', fontSize: '.82rem', color: 'var(--text2)' }}>Page {page} of {Math.ceil(total / limit)}</span>
          <button className="btn-secondary" onClick={() => loadEntries(page + 1)} disabled={page >= Math.ceil(total / limit)} style={{ padding: '5px 12px', fontSize: '.78rem' }}>Next →</button>
        </div>
      )}

      {ToastEl}
    </div>
  );
}

// ============================================================
//  Error Logs Panel
// ============================================================
function ErrorLogsPanel({ token }: { token: string }) {
  const [logs,     setLogs]     = useState<ErrorLog[]>([]);
  const [total,    setTotal]    = useState(0);
  const [page,     setPage]     = useState(1);
  const [loading,  setLoading]  = useState(true);
  const [expanded, setExpanded] = useState<number | null>(null);
  const { showToast, ToastEl }  = useToast();
  const limit = 50;

  const headers = { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` };

  const loadLogs = useCallback(async (p = 1) => {
    setLoading(true);
    try {
      const res  = await fetch(`${API}/errors?page=${p}&limit=${limit}`, { headers });
      const data = await res.json();
      setLogs(data.errors || []);
      setTotal(data.total || 0);
      setPage(p);
    } catch { showToast('Failed to load error logs', true); }
    finally { setLoading(false); }
  }, [token]);

  useEffect(() => {
    loadLogs(1);
    const interval = setInterval(() => loadLogs(page), 60000);
    return () => clearInterval(interval);
  }, []);

  async function clearAll() {
    if (!confirm('Clear ALL error logs?')) return;
    const res  = await fetch(`${API}/errors/all`, { method: 'DELETE', headers });
    const data = await res.json();
    showToast(res.ok ? `✅ ${data.message}` : `❌ ${data.error}`, !res.ok);
    if (res.ok) loadLogs(1);
  }

  async function deleteOne(id: number) {
    await fetch(`${API}/errors/${id}`, { method: 'DELETE', headers });
    setLogs(prev => prev.filter(l => l.id !== id));
    setTotal(t => t - 1);
  }

  function statusColor(code: number | null) {
    if (!code || code === 0) return '#6b7280';
    if (code >= 500) return '#ef4444';
    if (code >= 400) return '#f59e0b';
    return '#22c55e';
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, flexWrap: 'wrap', gap: 10 }}>
        <div style={{ fontSize: '.85rem', color: 'var(--text2)' }}>{total} total error{total !== 1 ? 's' : ''} · auto-refreshes every 60s</div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button className="btn-secondary" onClick={() => loadLogs(page)} style={{ padding: '5px 12px', fontSize: '.78rem' }}>🔄 Refresh</button>
          <button className="btn-secondary" onClick={clearAll} style={{ padding: '5px 12px', fontSize: '.78rem', color: 'var(--red)', borderColor: 'rgba(239,68,68,.3)' }}>🗑 Clear All</button>
        </div>
      </div>

      <div style={{ background: 'var(--surface)', borderRadius: 10, border: '1px solid var(--border)', overflow: 'hidden' }}>
        {loading ? (
          <div style={{ padding: 40, textAlign: 'center', color: 'var(--text2)' }}>Loading…</div>
        ) : logs.length === 0 ? (
          <div style={{ padding: 40, textAlign: 'center', color: 'var(--text2)' }}>✅ No error logs — looking good!</div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '.82rem' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border)' }}>
                {['Timestamp', 'Source', 'User', 'IP', 'Endpoint', 'Status', 'Type', 'Message', ''].map(h => (
                  <th key={h} style={{ padding: '10px 12px', textAlign: 'left', color: 'var(--text2)', fontWeight: 600, fontSize: '.72rem', textTransform: 'uppercase', letterSpacing: '.04em' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {logs.map(log => (
                <>
                  <tr key={log.id} style={{ borderBottom: '1px solid var(--border)', background: expanded === log.id ? 'rgba(240,165,0,.04)' : 'transparent' }}>
                    <td style={{ padding: '9px 12px', color: 'var(--text2)', whiteSpace: 'nowrap', fontSize: '.76rem' }}>{fmtTime(log.timestamp)}</td>
                    <td style={{ padding: '9px 12px' }}>
                      <span style={{ fontSize: '.7rem', fontWeight: 700, padding: '2px 6px', borderRadius: 4, background: log.source === 'client' ? 'rgba(59,130,246,.15)' : 'rgba(239,68,68,.12)', color: log.source === 'client' ? '#3b82f6' : '#ef4444' }}>
                        {log.source === 'client' ? '🌐 client' : '🖥 server'}
                      </span>
                    </td>
                    <td style={{ padding: '9px 12px', color: 'var(--text2)' }}>{log.user_email || '—'}</td>
                    <td style={{ padding: '9px 12px', color: 'var(--text2)', fontFamily: 'monospace', fontSize: '.75rem' }}>{log.ip_address || '—'}</td>
                    <td style={{ padding: '9px 12px', fontFamily: 'monospace', fontSize: '.75rem' }}>{log.method && log.path ? `${log.method} ${log.path}` : '—'}</td>
                    <td style={{ padding: '9px 12px' }}><span style={{ color: statusColor(log.status_code), fontWeight: 700 }}>{log.status_code || '—'}</span></td>
                    <td style={{ padding: '9px 12px', color: 'var(--accent)', fontSize: '.75rem' }}>{log.error_type || '—'}</td>
                    <td style={{ padding: '9px 12px', maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={log.message||''}>{log.message || '—'}</td>
                    <td style={{ padding: '9px 12px', whiteSpace: 'nowrap' }}>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button onClick={() => setExpanded(expanded === log.id ? null : log.id)} style={{ background: 'transparent', border: '1px solid var(--border)', borderRadius: 5, color: 'var(--text2)', padding: '2px 8px', fontSize: '.72rem', cursor: 'pointer' }}>
                          {expanded === log.id ? '▲' : '▼'}
                        </button>
                        <button onClick={() => deleteOne(log.id)} style={{ background: 'transparent', border: '1px solid rgba(239,68,68,.3)', borderRadius: 5, color: 'var(--red)', padding: '2px 8px', fontSize: '.72rem', cursor: 'pointer' }}>🗑</button>
                      </div>
                    </td>
                  </tr>
                  {expanded === log.id && (
                    <tr key={`exp-${log.id}`} style={{ background: 'rgba(240,165,0,.03)' }}>
                      <td colSpan={9} style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)' }}>
                        {log.stack && (
                          <div style={{ marginBottom: 10 }}>
                            <div style={{ fontSize: '.72rem', fontWeight: 700, color: 'var(--text2)', marginBottom: 4, textTransform: 'uppercase' }}>Stack Trace</div>
                            <pre style={{ margin: 0, fontSize: '.73rem', fontFamily: 'Courier New,monospace', color: '#fca5a5', background: 'rgba(239,68,68,.07)', padding: '10px 12px', borderRadius: 6, overflow: 'auto', maxHeight: 240, whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>{log.stack}</pre>
                          </div>
                        )}
                        {log.request_body && log.request_body !== '{}' && (
                          <div>
                            <div style={{ fontSize: '.72rem', fontWeight: 700, color: 'var(--text2)', marginBottom: 4, textTransform: 'uppercase' }}>Request Body</div>
                            <pre style={{ margin: 0, fontSize: '.73rem', fontFamily: 'Courier New,monospace', color: '#93c5fd', background: 'rgba(59,130,246,.07)', padding: '8px 12px', borderRadius: 6, overflow: 'auto', maxHeight: 120, whiteSpace: 'pre-wrap' }}>{log.request_body}</pre>
                          </div>
                        )}
                      </td>
                    </tr>
                  )}
                </>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {total > limit && (
        <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginTop: 16 }}>
          <button className="btn-secondary" onClick={() => loadLogs(page - 1)} disabled={page === 1} style={{ padding: '5px 12px', fontSize: '.78rem' }}>← Prev</button>
          <span style={{ lineHeight: '30px', fontSize: '.82rem', color: 'var(--text2)' }}>Page {page} of {Math.ceil(total / limit)}</span>
          <button className="btn-secondary" onClick={() => loadLogs(page + 1)} disabled={page >= Math.ceil(total / limit)} style={{ padding: '5px 12px', fontSize: '.78rem' }}>Next →</button>
        </div>
      )}
      {ToastEl}
    </div>
  );
}

// ============================================================
//  Shared modal components
// ============================================================

function ActionBtn({ label, color, onClick }: { label: string; color: string; onClick: () => void }) {
  return (
    <button onClick={onClick} style={{ background: 'transparent', border: `1px solid ${color}`, color, borderRadius: 6, padding: '3px 9px', fontSize: '.74rem', cursor: 'pointer', fontWeight: 600 }}
      onMouseOver={e => (e.currentTarget.style.background = `${color}22`)}
      onMouseOut={e  => (e.currentTarget.style.background = 'transparent')}>
      {label}
    </button>
  );
}

function ModalWrap({ title, children, onClose }: { title: string; children: React.ReactNode; onClose: () => void }) {
  return (
    <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal">
        <div className="modal-title">{title}</div>
        {children}
      </div>
    </div>
  );
}

function DownloadModal({ user, headers, onClose, showToast }: { user: User; headers: any; onClose: () => void; showToast: (m: string, e?: boolean) => void }) {
  const [stage, setStage]             = useState<'pick' | 'preview'>('pick');
  const [cars, setCars]               = useState<CarOption[]>([]);
  const [carId, setCarId]             = useState('all');
  const [loadingCars, setLoadingCars] = useState(true);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    fetch(`${API}/users/${user.id}/cars`, { headers }).then(r => r.json())
      .then(d => { setCars(d); setLoadingCars(false); })
      .catch(() => { showToast('Failed to load cars', true); onClose(); });
  }, []);

  const selectedCar = cars.find(c => c.id === carId);
  const carLabel    = carId === 'all' ? 'All Cars' : `${selectedCar?.name || carId}`;
  const fileName    = carId === 'all'
    ? `${user.email.split('@')[0]}_all_cars_records.xlsx`
    : `${user.email.split('@')[0]}_${(selectedCar?.name||carId).replace(/\s+/g,'_')}_records.xlsx`;

  async function handleDownload() {
    setDownloading(true);
    try {
      const res = await fetch(`${API}/users/${user.id}/export?carId=${carId}`, { headers });
      if (!res.ok) { showToast(`❌ ${(await res.json()).error}`, true); setDownloading(false); return; }
      const { fuelEntries, serviceEntries } = await res.json();

      const fuelRows = fuelEntries.map((e: any) => ({ Car: e.car_name, Date: e.date?.slice(0,10)||'', Odometer: e.odometer!=null?parseFloat(e.odometer):'', 'Fuel/Energy': e.fuel!=null?parseFloat(e.fuel):'', 'Price/Unit': e.price!=null?parseFloat(e.price):'', Distance: e.distance!=null?parseFloat(e.distance):'', Efficiency: e.mileage!=null?parseFloat(e.mileage):'', Amount: e.amount!=null?parseFloat(e.amount):'', Place: e.place||'', Country: e.country, Type: e.fuel_type }));
      const svcRows  = serviceEntries.map((s: any) => ({ Car: s.car_name, Date: s.date?.slice(0,10)||'', Odometer: s.odometer!=null?parseFloat(s.odometer):'', Amount: s.amount!=null?parseFloat(s.amount):'', Remarks: s.remarks||'' }));

      const wb    = XLSX.utils.book_new();
      const wsFuel = XLSX.utils.json_to_sheet(fuelRows.length ? fuelRows : [{ Car: 'No entries' }]);
      const wsSvc  = XLSX.utils.json_to_sheet(svcRows.length  ? svcRows  : [{ Car: 'No entries' }]);
      wsFuel['!cols'] = [{ wch:20},{wch:12},{wch:12},{wch:12},{wch:12},{wch:10},{wch:12},{wch:10},{wch:22},{wch:8},{wch:10}];
      wsSvc['!cols']  = [{ wch:20},{wch:12},{wch:12},{wch:10},{wch:40}];
      XLSX.utils.book_append_sheet(wb, wsFuel, 'Fuel Entries');
      XLSX.utils.book_append_sheet(wb, wsSvc,  'Service Entries');
      XLSX.writeFile(wb, fileName);
      showToast(`✅ Downloaded: ${fileName}`);
      onClose();
    } catch { showToast('❌ Export failed', true); }
    finally { setDownloading(false); }
  }

  if (stage === 'pick') {
    return (
      <ModalWrap title="📥 Download Records" onClose={onClose}>
        <p style={{ color: 'var(--text2)', fontSize: '.84rem', marginBottom: 14 }}>Downloading records for: <strong>{user.email}</strong></p>
        {loadingCars ? <div style={{ padding: '16px 0', color: 'var(--text2)' }}>Loading cars…</div> : (
          <div className="form-group" style={{ marginBottom: 16 }}>
            <label>Select Car</label>
            <select value={carId} onChange={e => setCarId(e.target.value)} style={{ width: '100%' }}>
              <option value="all">📦 All Cars (combined)</option>
              {cars.map(c => <option key={c.id} value={c.id}>{c.fuel_type==='electric'?'⚡':'⛽'} {c.name} ({c.country==='US'?'🇺🇸 USA':'🇮🇳 India'}){c.active?' ✦':''}</option>)}
            </select>
            {cars.length === 0 && <p style={{ color: 'var(--text2)', fontSize: '.78rem', marginTop: 6 }}>This user has no cars yet.</p>}
          </div>
        )}
        <div className="modal-actions">
          <button className="btn-secondary" onClick={onClose}>Cancel</button>
          <button className="btn-primary" onClick={() => setStage('preview')} disabled={loadingCars || cars.length === 0}>Next →</button>
        </div>
      </ModalWrap>
    );
  }

  return (
    <ModalWrap title="📥 Ready to Download" onClose={onClose}>
      <div style={{ background: 'rgba(34,197,94,.07)', border: '1px solid rgba(34,197,94,.2)', borderRadius: 8, padding: '14px 16px', marginBottom: 16, fontSize: '.85rem', lineHeight: 1.8 }}>
        <div><strong>User:</strong>   {user.email}</div>
        <div><strong>Car:</strong>    {carLabel}</div>
        <div><strong>File:</strong>   {fileName}</div>
        <div><strong>Sheets:</strong> Fuel Entries · Service Entries</div>
      </div>
      <div className="modal-actions">
        <button className="btn-secondary" onClick={() => setStage('pick')}>← Back</button>
        <button className="btn-primary" style={{ background: 'var(--green)' }} onClick={handleDownload} disabled={downloading}>
          {downloading ? 'Downloading…' : '📥 Download Excel'}
        </button>
      </div>
    </ModalWrap>
  );
}

function CreateUserModal({ headers, onDone, onClose, showToast }: { headers: any; onDone: () => void; onClose: () => void; showToast: (m: string, e?: boolean) => void }) {
  const [email, setEmail] = useState('');
  const [pwd, setPwd]     = useState('');
  const [busy, setBusy]   = useState(false);

  async function submit() {
    if (!email || !pwd) { showToast('Email and password are required', true); return; }
    setBusy(true);
    const res  = await fetch(`${API}/users`, { method: 'POST', headers, body: JSON.stringify({ email: email.trim().toLowerCase(), password: pwd }) });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) { showToast(`❌ ${data.error}`, true); return; }
    showToast(`✅ User ${email} created!`); onDone();
  }

  return (
    <ModalWrap title="➕ Create New User" onClose={onClose}>
      <div className="form-group" style={{ marginBottom: 12 }}>
        <label>Email Address</label>
        <input type="email" placeholder="user@example.com" value={email} onChange={e => setEmail(e.target.value)} disabled={busy} />
      </div>
      <div className="form-group" style={{ marginBottom: 4 }}>
        <label>Set Password</label>
        <input type="password" placeholder="Min 6 characters" value={pwd} onChange={e => setPwd(e.target.value)} disabled={busy} onKeyDown={e => e.key === 'Enter' && submit()} />
      </div>
      <p style={{ fontSize: '.76rem', color: 'var(--text2)', marginBottom: 16, lineHeight: 1.5 }}>User will be created as verified — they can log in immediately.</p>
      <div className="modal-actions">
        <button className="btn-secondary" onClick={onClose}>Cancel</button>
        <button className="btn-primary" onClick={submit} disabled={busy}>{busy ? 'Creating…' : 'Create User'}</button>
      </div>
    </ModalWrap>
  );
}

function ResetPwdModal({ user, headers, onDone, onClose, showToast }: { user: User; headers: any; onDone: () => void; onClose: () => void; showToast: (m: string, e?: boolean) => void }) {
  const [pwd, setPwd]   = useState('');
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!pwd) { showToast('New password is required', true); return; }
    if (pwd.length < 6) { showToast('Password must be at least 6 characters', true); return; }
    setBusy(true);
    const res  = await fetch(`${API}/users/${user.id}/password`, { method: 'PATCH', headers, body: JSON.stringify({ password: pwd }) });
    const data = await res.json();
    setBusy(false);
    if (!res.ok) { showToast(`❌ ${data.error}`, true); return; }
    onDone();
  }

  return (
    <ModalWrap title="🔑 Reset Password" onClose={onClose}>
      <p style={{ color: 'var(--text2)', fontSize: '.84rem', marginBottom: 14 }}>Setting new password for <strong>{user.email}</strong></p>
      <div className="form-group" style={{ marginBottom: 16 }}>
        <label>New Password</label>
        <input type="password" placeholder="Min 6 characters" value={pwd} onChange={e => setPwd(e.target.value)} disabled={busy} onKeyDown={e => e.key === 'Enter' && submit()} />
      </div>
      <div className="modal-actions">
        <button className="btn-secondary" onClick={onClose}>Cancel</button>
        <button className="btn-primary" onClick={submit} disabled={busy}>{busy ? 'Saving…' : 'Set Password'}</button>
      </div>
    </ModalWrap>
  );
}

function ConfirmModal({ title, body, confirmLabel, confirmColor, onConfirm, onClose }: { title: string; body: React.ReactNode; confirmLabel: string; confirmColor: string; onConfirm: () => void; onClose: () => void }) {
  return (
    <ModalWrap title={title} onClose={onClose}>
      <p style={{ color: 'var(--text2)', fontSize: '.84rem', lineHeight: 1.6, marginBottom: 18 }}>{body}</p>
      <div className="modal-actions">
        <button className="btn-secondary" onClick={onClose}>Cancel</button>
        <button className="btn-primary" style={{ background: confirmColor }} onClick={onConfirm}>{confirmLabel}</button>
      </div>
    </ModalWrap>
  );
}
