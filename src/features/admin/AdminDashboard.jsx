import React, { useCallback, useEffect, useMemo, useState } from 'react';
import './admin.css';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';
import { getAdminProfile, signOutAdmin } from '../../lib/adminAuth';
import { sendReservationStatusEmail } from '../../lib/reservationEmail';

const STATUS_OPTIONS = ['all', 'pending', 'confirmed', 'rejected', 'cancelled'];

const fmtDate = (iso) => {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};
const fmtTime = (time) => {
  if (!time) return '—';
  const [hh, mm] = time.split(':').map(Number);
  const dt = new Date();
  dt.setHours(hh, mm || 0, 0, 0);
  return dt.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
};
const todayISO = () => {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

export const AdminDashboard = () => {
  const [checking, setChecking] = useState(isSupabaseConfigured);
  const [profile, setProfile] = useState(null);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('');
  const [selected, setSelected] = useState(null);
  const [actionLoading, setActionLoading] = useState('');

  useEffect(() => { document.title = 'Admin Dashboard | Noema'; }, []);

  const load = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) return;
    setLoading(true);
    setError('');
    const { data, error: qError } = await supabase
      .from('reservations')
      .select('id, reference, full_name, email, phone, reservation_date, reservation_time, party_size, special_requests, status, created_at, notes_internal, email_last_status, email_last_error, email_last_sent_at')
      .order('reservation_date', { ascending: true })
      .order('reservation_time', { ascending: true })
      .limit(500);
    setLoading(false);
    if (qError) {
      setError(qError.message || 'Unable to load reservations.');
      setRows([]);
      return;
    }
    setRows(data || []);
  }, []);

  useEffect(() => {
    let mounted = true;
    if (!isSupabaseConfigured) return;
    (async () => {
      const { profile: p, error: pErr } = await getAdminProfile();
      if (!mounted) return;
      if (pErr || !p) {
        window.location.replace('/admin/login');
        return;
      }
      setProfile(p);
      setChecking(false);
    })();
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    if (profile) load();
  }, [profile, load]);

  const stats = useMemo(() => {
    const today = todayISO();
    const total = rows.length;
    const todayCount = rows.filter((r) => r.reservation_date === today).length;
    const pending = rows.filter((r) => r.status === 'pending').length;
    const confirmed = rows.filter((r) => r.status === 'confirmed').length;
    const cancelled = rows.filter((r) => r.status === 'cancelled').length;
    const upcoming = rows.filter((r) => r.reservation_date >= today && ['pending', 'confirmed'].includes(r.status)).length;
    return { total, todayCount, pending, confirmed, cancelled, upcoming };
  }, [rows]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (dateFilter && r.reservation_date !== dateFilter) return false;
      if (!q) return true;
      const hay = `${r.full_name} ${r.email} ${r.phone} ${r.reference}`.toLowerCase();
      return hay.includes(q);
    });
  }, [rows, search, statusFilter, dateFilter]);

  const onLogout = async () => {
    await signOutAdmin();
    window.location.assign('/admin/login');
  };

  const updateStatus = async (reservationId, newStatus) => {
    if (!isSupabaseConfigured || !supabase) return;
    setActionLoading(`${reservationId}:${newStatus}`);
    setError('');
    setNotice('');
    const { data, error: rpcError } = await supabase.rpc('admin_update_reservation_status', {
      p_reservation_id: reservationId,
      p_new_status: newStatus,
    });
    setActionLoading('');
    if (rpcError) {
      setError(rpcError.message || 'Unable to update reservation.');
      return;
    }
    const updated = Array.isArray(data) ? data[0] : data;
    const applied = updated?.id ? updated : null;
    if (applied) {
      setRows((prev) => prev.map((r) => (r.id === applied.id ? { ...r, ...applied } : r)));
      setSelected((prev) => (prev && prev.id === applied.id ? { ...prev, ...applied } : prev));
    } else {
      await load();
    }

    // Send status email only after DB status update succeeded.
    const emailResult = await sendReservationStatusEmail({ reservationId: applied?.id || reservationId, status: newStatus });
    const ref = applied?.reference || 'Reservation';
    if (emailResult.email_sent) {
      setNotice(`${ref} marked as ${newStatus}. Status email accepted by provider.`);
    } else {
      setNotice(`${ref} marked as ${newStatus}. Email was not confirmed: ${emailResult.error || 'provider did not confirm acceptance.'}`);
    }
  };

  if (checking) {
    return <main className="admin-shell"><div className="admin-wrap"><p className="admin-muted">Checking admin access…</p></div></main>;
  }
  if (!isSupabaseConfigured) {
    return (
      <main className="admin-shell">
        <div className="admin-wrap">
          <p className="reservation-demo-eyebrow">NOEMA · ADMIN</p>
          <h1 className="admin-title">Dashboard</h1>
          <div className="res-notice res-notice-warning">Supabase is not configured. Connect Supabase and apply migrations before using the admin dashboard.</div>
        </div>
      </main>
    );
  }
  if (!profile) return null;

  return (
    <main className="admin-shell">
      <div className="admin-wrap">
        <div className="admin-topbar">
          <div>
            <p className="reservation-demo-eyebrow">NOEMA · ADMIN</p>
            <h1 className="admin-title">Reservations</h1>
            <p className="admin-lead">Review and manage guest reservations.</p>
          </div>
          <div className="admin-topbar-actions">
            <span className="admin-user">{profile.full_name || profile.email}</span>
            <button type="button" className="button-primary admin-btn-secondary" onClick={load} disabled={loading}>{loading ? 'Refreshing…' : 'Refresh'}</button>
            <button type="button" className="button-primary admin-btn-secondary" onClick={onLogout}>Log Out</button>
          </div>
        </div>

        {error && <div className="res-notice res-notice-error" role="alert">{error}</div>}
        {notice && <div className="res-notice" role="status">{notice}</div>}

        <section className="admin-stats" aria-label="Reservation statistics">
          <div className="admin-stat"><span className="admin-stat-label">Total</span><span className="admin-stat-value">{stats.total}</span></div>
          <div className="admin-stat"><span className="admin-stat-label">Today</span><span className="admin-stat-value">{stats.todayCount}</span></div>
          <div className="admin-stat"><span className="admin-stat-label">Pending</span><span className="admin-stat-value">{stats.pending}</span></div>
          <div className="admin-stat"><span className="admin-stat-label">Confirmed</span><span className="admin-stat-value">{stats.confirmed}</span></div>
          <div className="admin-stat"><span className="admin-stat-label">Cancelled</span><span className="admin-stat-value">{stats.cancelled}</span></div>
          <div className="admin-stat"><span className="admin-stat-label">Upcoming</span><span className="admin-stat-value">{stats.upcoming}</span></div>
        </section>

        <section className="admin-card admin-filters" aria-label="Filters">
          <div className="res-field">
            <label className="res-field-label" htmlFor="adminSearch">Search</label>
            <input id="adminSearch" className="res-input" type="search" placeholder="Name, email, phone, reference" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <div className="res-field">
            <label className="res-field-label" htmlFor="adminStatus">Status</label>
            <select id="adminStatus" className="res-input res-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              {STATUS_OPTIONS.map((s) => <option key={s} value={s}>{s === 'all' ? 'All statuses' : s.charAt(0).toUpperCase() + s.slice(1)}</option>)}
            </select>
          </div>
          <div className="res-field">
            <label className="res-field-label" htmlFor="adminDate">Date</label>
            <input id="adminDate" className="res-input" type="date" value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} />
          </div>
        </section>

        <div className="admin-layout">
          <section className="admin-card admin-table-card" aria-label="Reservations list">
            <div className="admin-card-head">
              <span className="reservation-demo-label">Reservations</span>
              <span className="admin-count">{filtered.length} shown</span>
            </div>
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Ref</th>
                    <th>Guest</th>
                    <th>Date</th>
                    <th>Time</th>
                    <th>Guests</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.length === 0 && (
                    <tr><td colSpan="6" className="admin-empty">{loading ? 'Loading reservations…' : 'No reservations found.'}</td></tr>
                  )}
                  {filtered.map((r) => (
                    <tr key={r.id} className={selected?.id === r.id ? 'is-selected' : ''} onClick={() => setSelected(r)}>
                      <td className="admin-ref">{r.reference}</td>
                      <td>{r.full_name}</td>
                      <td>{fmtDate(r.reservation_date)}</td>
                      <td>{fmtTime(r.reservation_time)}</td>
                      <td>{r.party_size}</td>
                      <td><span className={`admin-status admin-status-${r.status}`}>{r.status}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="admin-card admin-detail" aria-label="Reservation details">
            <div className="admin-card-head">
              <span className="reservation-demo-label">Details</span>
            </div>
            {!selected ? (
              <p className="admin-muted">Select a reservation to view details and manage status.</p>
            ) : (
              <div className="admin-detail-body">
                <p className="admin-detail-ref">{selected.reference}</p>
                <dl className="admin-dl">
                  <div><dt>Name</dt><dd>{selected.full_name}</dd></div>
                  <div><dt>Email</dt><dd><a className="reservation-demo-link" href={`mailto:${selected.email}`}>{selected.email}</a></dd></div>
                  <div><dt>Phone</dt><dd><a className="reservation-demo-link" href={`tel:${selected.phone}`}>{selected.phone}</a></dd></div>
                  <div><dt>Date</dt><dd>{fmtDate(selected.reservation_date)}</dd></div>
                  <div><dt>Time</dt><dd>{fmtTime(selected.reservation_time)}</dd></div>
                  <div><dt>Guests</dt><dd>{selected.party_size}</dd></div>
                  <div><dt>Status</dt><dd><span className={`admin-status admin-status-${selected.status}`}>{selected.status}</span></dd></div>
                  <div><dt>Email status</dt><dd>{selected.email_last_status || '—'}</dd></div>
                  <div className="admin-dl-full"><dt>Special requests</dt><dd>{selected.special_requests || '—'}</dd></div>
                </dl>
                <div className="admin-actions">
                  <button type="button" className="button-primary admin-action-btn" disabled={actionLoading || selected.status === 'confirmed'} onClick={() => updateStatus(selected.id, 'confirmed')}>
                    {actionLoading === `${selected.id}:confirmed` ? 'Saving…' : 'Confirm'}
                  </button>
                  <button type="button" className="button-primary admin-action-btn" disabled={actionLoading || selected.status === 'rejected'} onClick={() => updateStatus(selected.id, 'rejected')}>
                    {actionLoading === `${selected.id}:rejected` ? 'Saving…' : 'Reject'}
                  </button>
                  <button type="button" className="button-primary admin-action-btn admin-action-danger" disabled={actionLoading || selected.status === 'cancelled'} onClick={() => updateStatus(selected.id, 'cancelled')}>
                    {actionLoading === `${selected.id}:cancelled` ? 'Saving…' : 'Cancel'}
                  </button>
                </div>
                <p className="admin-muted admin-action-note">Status changes are verified server-side (admin role + RPC). Email is attempted after DB update and reported only when the provider confirms acceptance.</p>
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  );
};
