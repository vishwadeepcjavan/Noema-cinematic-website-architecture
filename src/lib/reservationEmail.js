import { isSupabaseConfigured, supabase } from './supabase';

const EVENT_BY_STATUS = {
  confirmed: 'reservation_confirmed',
  rejected: 'reservation_rejected',
  cancelled: 'reservation_cancelled',
};

async function getFunctionUrl() {
  const base = import.meta.env.VITE_SUPABASE_URL;
  if (!base) return null;
  return `${base.replace(/\/$/, '')}/functions/v1/send-reservation-email`;
}

async function parseResponse(res) {
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = { raw: text }; }
  return data;
}

export async function sendBookingReceivedEmail({ reference, email }) {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, email_sent: false, error: 'Supabase is not configured.' };
  }
  const url = await getFunctionUrl();
  if (!url) return { ok: false, email_sent: false, error: 'Supabase URL is missing.' };

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': import.meta.env.VITE_SUPABASE_ANON_KEY,
      },
      body: JSON.stringify({ eventType: 'booking_received', reference, email }),
    });
    const data = await parseResponse(res);
    if (!res.ok || !data?.email_sent) {
      return { ok: false, email_sent: false, error: data?.error || 'Email provider did not confirm acceptance.', data };
    }
    return { ok: true, email_sent: true, data };
  } catch (err) {
    return { ok: false, email_sent: false, error: err instanceof Error ? err.message : 'Email request failed.' };
  }
}

export async function sendReservationStatusEmail({ reservationId, status }) {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, email_sent: false, error: 'Supabase is not configured.' };
  }
  const eventType = EVENT_BY_STATUS[status];
  if (!eventType) return { ok: false, email_sent: false, error: 'Unsupported status email event.' };

  const { data: sessionData } = await supabase.auth.getSession();
  const token = sessionData?.session?.access_token;
  if (!token) return { ok: false, email_sent: false, error: 'Admin authentication is required.' };

  const url = await getFunctionUrl();
  if (!url) return { ok: false, email_sent: false, error: 'Supabase URL is missing.' };

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'apikey': import.meta.env.VITE_SUPABASE_ANON_KEY,
        'Authorization': `Bearer ${token}`,
      },
      body: JSON.stringify({ eventType, reservationId }),
    });
    const data = await parseResponse(res);
    if (!res.ok || !data?.email_sent) {
      return { ok: false, email_sent: false, error: data?.error || 'Email provider did not confirm acceptance.', data };
    }
    return { ok: true, email_sent: true, data };
  } catch (err) {
    return { ok: false, email_sent: false, error: err instanceof Error ? err.message : 'Email request failed.' };
  }
}
