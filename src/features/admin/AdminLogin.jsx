import React, { useEffect, useState } from 'react';
import './admin.css';
import { isSupabaseConfigured } from '../../lib/supabase';
import { getAdminProfile, signInAdmin } from '../../lib/adminAuth';

export const AdminLogin = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(isSupabaseConfigured);

  useEffect(() => {
    document.title = 'Admin Login | Noema';
  }, []);

  useEffect(() => {
    let mounted = true;
    if (!isSupabaseConfigured) return;
    (async () => {
      const { profile } = await getAdminProfile();
      if (!mounted) return;
      if (profile) {
        window.location.replace('/admin');
        return;
      }
      setChecking(false);
    })();
    return () => { mounted = false; };
  }, []);

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!isSupabaseConfigured) {
      setError('Supabase is not configured. Add environment variables before using admin access.');
      return;
    }
    if (!email.trim() || !password) {
      setError('Email and password are required.');
      return;
    }
    setLoading(true);
    const { error: signInError } = await signInAdmin(email.trim(), password);
    setLoading(false);
    if (signInError) {
      setError(signInError.message || 'Unable to sign in.');
      return;
    }
    window.location.assign('/admin');
  };

  return (
    <main className="admin-shell">
      <div className="admin-auth-wrap">
        <a className="reservation-demo-back" href="/">← Back to Noema</a>
        <p className="reservation-demo-eyebrow">NOEMA · ADMIN</p>
        <h1 className="admin-title">Admin Access</h1>
        <p className="admin-lead">Sign in to manage reservations. Authorized staff only.</p>

        <div className="admin-card admin-auth-card">
          {!isSupabaseConfigured && (
            <div className="res-notice res-notice-warning" role="status">
              Supabase is not configured. Admin authentication requires live Supabase credentials and an admin user record.
            </div>
          )}
          {checking ? (
            <p className="admin-muted">Checking session…</p>
          ) : (
            <form className="admin-form" onSubmit={onSubmit} noValidate>
              <div className="res-field">
                <label className="res-field-label" htmlFor="adminEmail">Email</label>
                <input id="adminEmail" className="res-input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <div className="res-field">
                <label className="res-field-label" htmlFor="adminPassword">Password</label>
                <input id="adminPassword" className="res-input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
              </div>
              {error && <div className="res-notice res-notice-error" role="alert">{error}</div>}
              <button type="submit" className="button-primary res-submit" disabled={loading || !isSupabaseConfigured}>
                {loading ? 'Signing in…' : 'Sign In'}
              </button>
            </form>
          )}
        </div>
        <p className="reservation-demo-footnote">No public admin registration. Access is restricted to authorized accounts.</p>
      </div>
    </main>
  );
};
