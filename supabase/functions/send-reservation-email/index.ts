import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';

type EventType = 'booking_received' | 'reservation_confirmed' | 'reservation_rejected' | 'reservation_cancelled';

type ReservationRow = {
  id: string;
  reference: string;
  full_name: string;
  email: string;
  reservation_date: string;
  reservation_time: string;
  party_size: number;
  status: string;
};

type EmailEventRow = {
  id: string;
  reservation_id: string;
  event_type: EventType;
  status: string;
  attempt_count: number;
  provider_message_id: string | null;
};

const EVENT_TO_STATUS: Record<EventType, string> = {
  booking_received: 'pending',
  reservation_confirmed: 'confirmed',
  reservation_rejected: 'rejected',
  reservation_cancelled: 'cancelled',
};

const VALID_EVENTS = new Set<EventType>(['booking_received', 'reservation_confirmed', 'reservation_rejected', 'reservation_cancelled']);
const RATE_WINDOW_MS = 60_000;
const RATE_MAX = 20; // best-effort per isolate
const rateMap = new Map<string, { count: number; resetAt: number }>();

function getAllowedOrigin(req: Request) {
  const configured = (Deno.env.get('ALLOWED_ORIGINS') || Deno.env.get('SITE_URL') || '')
    .split(',')
    .map((s) => s.trim().replace(/\/$/, ''))
    .filter(Boolean);
  const origin = (req.headers.get('origin') || '').replace(/\/$/, '');

  if (configured.length > 0) {
    if (origin && configured.includes(origin)) return origin;
    return configured[0]; // browser will block mismatched origins
  }

  // No production origin configured: allow localhost dev only; do not use wildcard.
  if (origin && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) return origin;
  console.warn('[email] ALLOWED_ORIGINS/SITE_URL not set and origin is not localhost; refusing permissive CORS.');
  return 'https://invalid-origin.local';
}

function corsHeaders(req: Request) {
  return {
    'Access-Control-Allow-Origin': getAllowedOrigin(req),
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  };
}

function json(req: Request, body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(req), 'Content-Type': 'application/json' },
  });
}

function log(level: 'info' | 'warn' | 'error', message: string, meta: Record<string, unknown> = {}) {
  const entry = { level, message, ...meta, ts: new Date().toISOString() };
  const line = JSON.stringify(entry);
  if (level === 'error') console.error(line);
  else if (level === 'warn') console.warn(line);
  else console.log(line);
}

function getClientIp(req: Request) {
  return req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || req.headers.get('cf-connecting-ip') || 'unknown';
}

function checkRateLimit(key: string) {
  const now = Date.now();
  const entry = rateMap.get(key);
  if (!entry || entry.resetAt <= now) {
    rateMap.set(key, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return true;
  }
  entry.count += 1;
  return entry.count <= RATE_MAX;
}

function escapeHtml(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function formatDate(iso: string) {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return dt.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}

function formatTime(time: string) {
  const [hh, mm] = time.split(':').map(Number);
  const dt = new Date(Date.UTC(2000, 0, 1, hh, mm || 0, 0));
  return dt.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' });
}

function eventSubject(eventType: EventType, reference: string) {
  switch (eventType) {
    case 'booking_received': return `Reservation received (${reference}) — Noema`;
    case 'reservation_confirmed': return `Reservation confirmed (${reference}) — Noema`;
    case 'reservation_rejected': return `Reservation update (${reference}) — Noema`;
    case 'reservation_cancelled': return `Reservation cancelled (${reference}) — Noema`;
  }
}

function eventCopy(eventType: EventType) {
  switch (eventType) {
    case 'booking_received':
      return {
        eyebrow: 'Reservation Received',
        heading: "We've received your reservation request",
        intro: "Thank you for choosing Noema. Your request has been received and is currently pending review. We'll follow up once your reservation is confirmed.",
        statusLabel: 'Pending review',
      };
    case 'reservation_confirmed':
      return {
        eyebrow: 'Reservation Confirmed',
        heading: 'Your table is confirmed',
        intro: 'We look forward to welcoming you to Noema. Your reservation details are confirmed below.',
        statusLabel: 'Confirmed',
      };
    case 'reservation_rejected':
      return {
        eyebrow: 'Reservation Update',
        heading: "We couldn't confirm this reservation",
        intro: "Thank you for your interest in Noema. Unfortunately, we're unable to confirm this reservation request at the selected time. Please feel free to request another time.",
        statusLabel: 'Not confirmed',
      };
    case 'reservation_cancelled':
      return {
        eyebrow: 'Reservation Cancelled',
        heading: 'Your reservation has been cancelled',
        intro: "This reservation has been cancelled. If this was unexpected or you'd like to book a new time, we'd be happy to assist.",
        statusLabel: 'Cancelled',
      };
  }
}

function buildHtml(reservation: ReservationRow, eventType: EventType) {
  const copy = eventCopy(eventType);
  const name = escapeHtml(reservation.full_name || 'Guest');
  const ref = escapeHtml(reservation.reference);
  const date = escapeHtml(formatDate(reservation.reservation_date));
  const time = escapeHtml(formatTime(reservation.reservation_time));
  const guests = String(reservation.party_size);
  const status = escapeHtml(copy.statusLabel);
  const preheader = escapeHtml(copy.intro);
  const title = escapeHtml(eventSubject(eventType, reservation.reference));

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="x-apple-disable-message-reformatting" />
  <title>${title}</title>
</head>
<body style="margin:0;padding:0;background-color:#f4efe7;color:#1a1815;font-family:Georgia,'Times New Roman',serif;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">${preheader}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f4efe7;margin:0;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:640px;background-color:#fffaf2;border:1px solid #ddd3c2;">
          <tr>
            <td style="padding:32px 32px 20px;border-bottom:1px solid #e5dccb;background-color:#100e0b;color:#f3ede2;">
              <p style="margin:0 0 14px;font-size:11px;line-height:1.6;letter-spacing:2px;text-transform:uppercase;color:#d8ccb2;font-family:Arial,Helvetica,sans-serif;">Noema Greek Gastrobar</p>
              <p style="margin:0 0 10px;font-size:12px;line-height:1.6;letter-spacing:1.6px;text-transform:uppercase;color:#d8ccb2;font-family:Arial,Helvetica,sans-serif;">${escapeHtml(copy.eyebrow)}</p>
              <h1 style="margin:0;font-size:34px;line-height:1.15;font-weight:400;color:#f6f1e8;font-family:Georgia,'Times New Roman',serif;">${escapeHtml(copy.heading)}</h1>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 32px 8px;">
              <p style="margin:0 0 16px;font-size:16px;line-height:1.8;color:#2a2622;font-family:Arial,Helvetica,sans-serif;">Dear ${name},</p>
              <p style="margin:0 0 20px;font-size:16px;line-height:1.8;color:#2a2622;font-family:Arial,Helvetica,sans-serif;">${escapeHtml(copy.intro)}</p>
            </td>
          </tr>
          <tr>
            <td style="padding:0 32px 24px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #ddd3c2;background-color:#fbf7ef;">
                <tr><td style="padding:18px 20px 8px;font-size:11px;line-height:1.6;letter-spacing:1.6px;text-transform:uppercase;color:#6f675a;font-family:Arial,Helvetica,sans-serif;">Reservation details</td></tr>
                <tr><td style="padding:0 20px 14px;">
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                    <tr><td style="padding:8px 0;width:140px;font-size:13px;line-height:1.7;color:#6f675a;font-family:Arial,Helvetica,sans-serif;">Reference</td><td style="padding:8px 0;font-size:16px;line-height:1.7;color:#1a1815;font-family:Georgia,'Times New Roman',serif;">${ref}</td></tr>
                    <tr><td style="padding:8px 0;font-size:13px;line-height:1.7;color:#6f675a;font-family:Arial,Helvetica,sans-serif;">Date</td><td style="padding:8px 0;font-size:15px;line-height:1.7;color:#1a1815;font-family:Arial,Helvetica,sans-serif;">${date}</td></tr>
                    <tr><td style="padding:8px 0;font-size:13px;line-height:1.7;color:#6f675a;font-family:Arial,Helvetica,sans-serif;">Time</td><td style="padding:8px 0;font-size:15px;line-height:1.7;color:#1a1815;font-family:Arial,Helvetica,sans-serif;">${time}</td></tr>
                    <tr><td style="padding:8px 0;font-size:13px;line-height:1.7;color:#6f675a;font-family:Arial,Helvetica,sans-serif;">Guests</td><td style="padding:8px 0;font-size:15px;line-height:1.7;color:#1a1815;font-family:Arial,Helvetica,sans-serif;">${guests}</td></tr>
                    <tr><td style="padding:8px 0;font-size:13px;line-height:1.7;color:#6f675a;font-family:Arial,Helvetica,sans-serif;">Status</td><td style="padding:8px 0;font-size:15px;line-height:1.7;color:#1a1815;font-family:Arial,Helvetica,sans-serif;">${status}</td></tr>
                  </table>
                </td></tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:0 32px 28px;">
              <p style="margin:0;font-size:14px;line-height:1.8;color:#5f584f;font-family:Arial,Helvetica,sans-serif;">Noema Greek Gastrobar<br />125 W Kinzie Street, Chicago, IL 60654<br /><span style="color:#5f584f;">+1 (312) 555-0147</span></p>
            </td>
          </tr>
          <tr>
            <td style="padding:18px 32px;background-color:#f6f1e8;border-top:1px solid #e5dccb;">
              <p style="margin:0;font-size:12px;line-height:1.7;color:#6f675a;font-family:Arial,Helvetica,sans-serif;">This message was sent regarding your Noema reservation (${ref}). If you need assistance, please contact the restaurant directly.</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function buildText(reservation: ReservationRow, eventType: EventType) {
  const copy = eventCopy(eventType);
  return [
    'NOEMA GREEK GASTROBAR', '', copy.heading, '', `Dear ${reservation.full_name},`, '',
    copy.intro, '', `Reference: ${reservation.reference}`, `Date: ${formatDate(reservation.reservation_date)}`,
    `Time: ${formatTime(reservation.reservation_time)}`, `Guests: ${reservation.party_size}`, `Status: ${copy.statusLabel}`,
    '', 'Noema Greek Gastrobar', '125 W Kinzie Street, Chicago, IL 60654', '+1 (312) 555-0147',
  ].join('\n');
}

async function sendWithResend(params: { apiKey: string; from: string; to: string; subject: string; html: string; text: string; replyTo?: string; }) {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${params.apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: params.from,
      to: [params.to],
      subject: params.subject,
      html: params.html,
      text: params.text,
      ...(params.replyTo ? { reply_to: params.replyTo } : {}),
    }),
  });
  const text = await res.text();
  let data: any = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = { raw: text }; }
  return { ok: res.ok, status: res.status, data };
}

Deno.serve(async (req) => {
  const origin = getAllowedOrigin(req);
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders(req) });
  if (req.method !== 'POST') return json(req, { error: 'Method not allowed.' }, 405);

  const ip = getClientIp(req);
  if (!checkRateLimit(`${ip}:${req.method}`)) {
    log('warn', 'rate_limited', { ip });
    return json(req, { error: 'Too many requests. Please try again shortly.', email_sent: false }, 429);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const resendApiKey = Deno.env.get('RESEND_API_KEY');
  const from = Deno.env.get('RESERVATION_FROM_EMAIL') || Deno.env.get('EMAIL_FROM') || 'Noema Reservations <onboarding@resend.dev>';
  const replyTo = Deno.env.get('RESERVATION_REPLY_TO') || undefined;

  if (!supabaseUrl || !serviceRoleKey) {
    log('error', 'server_misconfigured', { hasUrl: !!supabaseUrl, hasServiceRole: !!serviceRoleKey });
    return json(req, { error: 'Server configuration is incomplete.', email_sent: false }, 500);
  }
  if (!resendApiKey) {
    log('warn', 'email_provider_not_configured', {});
    return json(req, { error: 'Email provider is not configured (missing RESEND_API_KEY).', email_sent: false }, 500);
  }

  const contentLength = Number(req.headers.get('content-length') || 0);
  if (contentLength > 10_000) return json(req, { error: 'Request too large.' }, 413);

  let payload: any;
  try {
    const raw = await req.text();
    if (raw.length > 10_000) return json(req, { error: 'Request too large.' }, 413);
    payload = raw ? JSON.parse(raw) : {};
  } catch {
    return json(req, { error: 'Invalid JSON body.' }, 400);
  }

  const eventType = String(payload?.eventType || '') as EventType;
  if (!VALID_EVENTS.has(eventType)) return json(req, { error: 'Invalid email event type.' }, 400);

  const reservationId = typeof payload?.reservationId === 'string' ? payload.reservationId : null;
  const reference = typeof payload?.reference === 'string' ? payload.reference.trim() : null;
  const claimEmail = typeof payload?.email === 'string' ? payload.email.trim().toLowerCase() : null;

  if (!reservationId && (!reference || !claimEmail)) {
    return json(req, { error: 'reservationId or (reference and email) is required.' }, 400);
  }

  const admin = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });

  try {
    // Authorization
    if (eventType === 'booking_received') {
      if (!reference || !claimEmail) return json(req, { error: 'reference and email are required for booking_received.' }, 400);
    } else {
      const authHeader = req.headers.get('Authorization') || '';
      const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
      if (!token) return json(req, { error: 'Authentication required.' }, 401);

      const userClient = createClient(supabaseUrl, Deno.env.get('SUPABASE_ANON_KEY') || serviceRoleKey, {
        auth: { persistSession: false, autoRefreshToken: false },
        global: { headers: { Authorization: `Bearer ${token}` } },
      });
      const { data: userData, error: userError } = await userClient.auth.getUser(token);
      if (userError || !userData?.user) return json(req, { error: 'Invalid authentication token.' }, 401);

      const { data: adminRow, error: adminError } = await admin
        .from('admin_users').select('id').eq('auth_user_id', userData.user.id).eq('is_active', true).maybeSingle();
      if (adminError || !adminRow) {
        log('warn', 'admin_auth_denied', { userId: userData.user.id, eventType });
        return json(req, { error: 'Not authorized.' }, 403);
      }
    }

    // Load reservation
    let reservationQuery = admin
      .from('reservations')
      .select('id, reference, full_name, email, reservation_date, reservation_time, party_size, status')
      .limit(1);
    if (reservationId) reservationQuery = reservationQuery.eq('id', reservationId);
    else reservationQuery = reservationQuery.eq('reference', reference!).eq('email', claimEmail!);

    const { data: reservation, error: reservationError } = await reservationQuery.maybeSingle<ReservationRow>();
    if (reservationError) {
      log('error', 'reservation_lookup_failed', { eventType, message: reservationError.message });
      return json(req, { error: 'Unable to load reservation.', email_sent: false }, 500);
    }
    if (!reservation) return json(req, { error: 'Reservation not found.', email_sent: false }, 404);

    if (eventType === 'booking_received') {
      if (reservation.email.toLowerCase() !== claimEmail || reservation.reference !== reference) {
        log('warn', 'booking_email_claim_mismatch', { reservationId: reservation.id, eventType });
        return json(req, { error: 'Reservation verification failed.', email_sent: false }, 403);
      }
    }

    const expectedStatus = EVENT_TO_STATUS[eventType];
    if (reservation.status !== expectedStatus) {
      return json(req, { error: `Reservation status does not match ${eventType}.`, email_sent: false, status: reservation.status }, 409);
    }

    const idempotencyKey = `${reservation.id}:${eventType}`;
    const { data: existing, error: existingError } = await admin
      .from('reservation_email_events')
      .select('id, reservation_id, event_type, status, attempt_count, provider_message_id')
      .eq('reservation_id', reservation.id)
      .eq('event_type', eventType)
      .maybeSingle<EmailEventRow>();
    if (existingError) {
      log('error', 'email_event_lookup_failed', { reservationId: reservation.id, eventType, message: existingError.message });
      return json(req, { error: 'Unable to check email delivery state.', email_sent: false }, 500);
    }

    if (existing?.status === 'accepted') {
      log('info', 'email_duplicate_accepted', { reservationId: reservation.id, eventType, reference: reservation.reference });
      return json(req, {
        ok: true, email_sent: true, duplicate: true, event_type: eventType,
        reservation_id: reservation.id, reference: reservation.reference,
        provider_message_id: existing.provider_message_id, message: 'Email was already accepted by the provider.',
      });
    }

    const subject = eventSubject(eventType, reservation.reference);
    const html = buildHtml(reservation, eventType);
    const text = buildText(reservation, eventType);
    const nextAttempt = (existing?.attempt_count || 0) + 1;

    const baseEvent = {
      reservation_id: reservation.id,
      event_type: eventType,
      recipient_email: reservation.email,
      subject,
      provider: 'resend',
      status: 'pending',
      attempt_count: nextAttempt,
      last_error: null,
      idempotency_key: idempotencyKey,
      sent_at: new Date().toISOString(),
    };

    let eventId = existing?.id || null;
    if (existing) {
      const { error: updErr } = await admin.from('reservation_email_events').update(baseEvent).eq('id', existing.id);
      if (updErr) return json(req, { error: 'Unable to record email attempt.', email_sent: false }, 500);
    } else {
      const { data: ins, error: insErr } = await admin.from('reservation_email_events').insert(baseEvent).select('id').single();
      if (insErr) {
        const { data: raced } = await admin.from('reservation_email_events').select('id, status, provider_message_id').eq('idempotency_key', idempotencyKey).maybeSingle();
        if (raced?.status === 'accepted') {
          return json(req, { ok: true, email_sent: true, duplicate: true, event_type: eventType, reservation_id: reservation.id, reference: reservation.reference, provider_message_id: raced.provider_message_id, message: 'Email was already accepted by the provider.' });
        }
        return json(req, { error: 'Unable to record email attempt.', email_sent: false }, 500);
      }
      eventId = ins.id;
    }

    const provider = await sendWithResend({ apiKey: resendApiKey, from, to: reservation.email, subject, html, text, replyTo });
    const accepted = provider.ok && typeof provider.data?.id === 'string';
    const finalStatus = accepted ? 'accepted' : 'failed';
    const providerMessageId = accepted ? provider.data.id : null;
    const lastError = accepted ? null : (provider.data?.message || provider.data?.error || `Resend request failed (${provider.status})`);

    await admin.from('reservation_email_events').update({
      status: finalStatus,
      provider_message_id: providerMessageId,
      provider_response: provider.data,
      last_error: lastError,
      accepted_at: accepted ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    }).eq('id', eventId);

    await admin.from('reservations').update({
      email_last_status: accepted ? `${eventType}:accepted` : `${eventType}:failed`,
      email_last_error: lastError,
      email_last_sent_at: accepted ? new Date().toISOString() : null,
    }).eq('id', reservation.id);

    if (!accepted) {
      log('warn', 'email_provider_not_accepted', { reservationId: reservation.id, eventType, status: provider.status });
      return json(req, {
        ok: false, email_sent: false, event_type: eventType,
        reservation_id: reservation.id, reference: reservation.reference,
        error: 'Email provider did not confirm acceptance.',
        provider: { status: provider.status, response: provider.data },
      }, 502);
    }

    log('info', 'email_accepted', { reservationId: reservation.id, eventType, reference: reservation.reference, providerMessageId });
    return json(req, {
      ok: true, email_sent: true, event_type: eventType,
      reservation_id: reservation.id, reference: reservation.reference,
      provider_message_id: providerMessageId, message: 'Email accepted by provider.',
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected error';
    log('error', 'unhandled_email_error', { message, eventType });
    return json(req, { error: 'Unexpected server error.', email_sent: false }, 500);
  }
});
