import React, { useEffect, useMemo, useRef, useState } from 'react';
import './ReservationsDemo.css';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { sendBookingReceivedEmail } from '../lib/reservationEmail';

const GUEST_OPTIONS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const pad = (n) => String(n).padStart(2, '0');
const toISODate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromISODate = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const startOfMonth = (d) => new Date(d.getFullYear(), d.getMonth(), 1);
const endOfMonth = (d) => new Date(d.getFullYear(), d.getMonth() + 1, 0);
const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
const addMonths = (d, n) => new Date(d.getFullYear(), d.getMonth() + n, 1);
const formatLongDate = (iso) => {
  if (!iso) return '';
  const d = fromISODate(iso);
  return d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
};
const formatTime = (time) => {
  if (!time) return '';
  const [hh, mm] = time.split(':').map(Number);
  const dt = new Date();
  dt.setHours(hh, mm || 0, 0, 0);
  return dt.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
};

const initialForm = {
  fullName: '',
  email: '',
  phone: '',
  partySize: '2',
  reservationDate: '',
  reservationTime: '',
  specialRequests: '',
};

function validate(form) {
  const errors = {};
  const name = form.fullName.trim();
  const email = form.email.trim();
  const phone = form.phone.trim();
  if (name.length < 2 || name.length > 120) errors.fullName = 'Please enter your full name.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) errors.email = 'Please enter a valid email address.';
  if (phone.replace(/\D/g, '').length < 7 || phone.length > 40) errors.phone = 'Please enter a valid phone number.';
  const party = Number(form.partySize);
  if (!Number.isInteger(party) || party < 1 || party > 10) errors.partySize = 'Please select a party size between 1 and 10.';
  if (!form.reservationDate) errors.reservationDate = 'Please select a reservation date.';
  if (!form.reservationTime) errors.reservationTime = 'Please select an available time.';
  if (form.specialRequests.trim().length > 500) errors.specialRequests = 'Special requests must be 500 characters or fewer.';
  return errors;
}

function Calendar({ selectedDate, onSelect, minDate, maxDate }) {
  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);
  const min = minDate || today;
  const max = maxDate || new Date(today.getFullYear(), today.getMonth(), today.getDate() + 60);
  const selected = selectedDate ? fromISODate(selectedDate) : null;
  const [viewMonth, setViewMonth] = useState(() => startOfMonth(selected || min));

  useEffect(() => {
    if (selectedDate) setViewMonth(startOfMonth(fromISODate(selectedDate)));
  }, [selectedDate]);

  const monthStart = startOfMonth(viewMonth);
  const monthEnd = endOfMonth(viewMonth);
  const daysInMonth = monthEnd.getDate();
  const leading = monthStart.getDay();
  const cells = [];
  for (let i = 0; i < leading; i += 1) cells.push(null);
  for (let day = 1; day <= daysInMonth; day += 1) cells.push(new Date(viewMonth.getFullYear(), viewMonth.getMonth(), day));

  const canGoPrev = addMonths(monthStart, 0) > startOfMonth(min);
  const canGoNext = startOfMonth(addMonths(monthStart, 1)) <= startOfMonth(max);

  return (
    <div className="res-calendar" aria-label="Reservation calendar">
      <div className="res-calendar-header">
        <button
          type="button"
          className="res-calendar-nav"
          onClick={() => canGoPrev && setViewMonth(addMonths(monthStart, -1))}
          disabled={!canGoPrev}
          aria-label="Previous month"
        >
          ←
        </button>
        <div className="res-calendar-month">
          {monthStart.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
        </div>
        <button
          type="button"
          className="res-calendar-nav"
          onClick={() => canGoNext && setViewMonth(addMonths(monthStart, 1))}
          disabled={!canGoNext}
          aria-label="Next month"
        >
          →
        </button>
      </div>
      <div className="res-calendar-weekdays">
        {WEEKDAYS.map((d) => (
          <span key={d} className="res-calendar-weekday">{d}</span>
        ))}
      </div>
      <div className="res-calendar-grid" role="grid">
        {cells.map((date, idx) => {
          if (!date) return <span key={`e-${idx}`} className="res-calendar-cell is-empty" aria-hidden="true" />;
          const iso = toISODate(date);
          const disabled = date < min || date > max;
          const isSelected = selected && sameDay(date, selected);
          const isToday = sameDay(date, today);
          return (
            <button
              key={iso}
              type="button"
              role="gridcell"
              aria-selected={isSelected}
              className={[
                'res-calendar-cell',
                isSelected ? 'is-selected' : '',
                isToday ? 'is-today' : '',
                disabled ? 'is-disabled' : '',
              ].filter(Boolean).join(' ')}
              disabled={disabled}
              onClick={() => onSelect(iso)}
            >
              {date.getDate()}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export const ReservationsDemo = () => {
  const [form, setForm] = useState(initialForm);
  const [errors, setErrors] = useState({});
  const [slots, setSlots] = useState([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [slotsError, setSlotsError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmation, setConfirmation] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [emailNotice, setEmailNotice] = useState('');
  const submitLockRef = useRef(false);
  const idempotencyRef = useRef(null);

  useEffect(() => {
    document.title = 'Reserve a Table | Noema';
  }, []);

  const minDate = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);
  const maxDate = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + 60);
    return d;
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function loadSlots() {
      setSlots([]);
      setSlotsError('');
      if (!form.reservationDate || !form.partySize) return;
      if (!isSupabaseConfigured || !supabase) {
        setSlotsError('The reservation system is not configured yet. Please contact the restaurant directly.');
        return;
      }
      setSlotsLoading(true);
      const { data, error } = await supabase.rpc('get_available_time_slots', {
        p_reservation_date: form.reservationDate,
        p_party_size: Number(form.partySize),
      });
      if (cancelled) return;
      setSlotsLoading(false);
      if (error) {
        setSlotsError(error.message || 'Unable to load availability right now. Please try again.');
        return;
      }
      const available = (data || []).filter((s) => s.is_available);
      setSlots(available);
      if (available.length === 0) {
        setSlotsError('No available times for the selected date and party size. Please choose another date.');
      }
    }
    loadSlots();
    return () => { cancelled = true; };
  }, [form.reservationDate, form.partySize, refreshKey]);

  const onChange = (field) => (e) => {
    const value = e.target.value;
    setForm((prev) => ({
      ...prev,
      [field]: value,
      ...(field === 'partySize' ? { reservationTime: '' } : {}),
    }));
    setErrors((prev) => ({ ...prev, [field]: '' }));
    setSubmitError('');
  };

  const onDateSelect = (iso) => {
    setForm((prev) => ({ ...prev, reservationDate: iso, reservationTime: '' }));
    setErrors((prev) => ({ ...prev, reservationDate: '', reservationTime: '' }));
    setSubmitError('');
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');

    // A ref blocks same-tick double submissions before React updates state.
    if (submitLockRef.current) return;
    submitLockRef.current = true;

    try {
      const nextErrors = validate(form);
      if (!isSupabaseConfigured || !supabase) {
        nextErrors.submit = 'The reservation system is not configured yet. Please try again after setup is complete.';
      }
      setErrors(nextErrors);
      if (Object.keys(nextErrors).length > 0) {
        if (nextErrors.submit) setSubmitError(nextErrors.submit);
        return;
      }

      const payload = {
        p_full_name: form.fullName.trim(),
        p_email: form.email.trim(),
        p_phone: form.phone.trim(),
        p_reservation_date: form.reservationDate,
        p_reservation_time: form.reservationTime,
        p_party_size: Number(form.partySize),
        p_special_requests: form.specialRequests.trim() || null,
      };

      // Reuse the key only for retries of identical booking data.
      const requestFingerprint = JSON.stringify(payload);
      if (!idempotencyRef.current || idempotencyRef.current.fingerprint !== requestFingerprint) {
        if (!globalThis.crypto?.randomUUID) {
          setSubmitError('This browser cannot create a secure booking request ID. Please use an updated browser and try again.');
          return;
        }
        idempotencyRef.current = {
          fingerprint: requestFingerprint,
          key: globalThis.crypto.randomUUID(),
        };
      }
      payload.p_idempotency_key = idempotencyRef.current.key;

      setSubmitting(true);

      let data;
      let error;
      try {
        ({ data, error } = await supabase.rpc('create_reservation', payload));
      } catch (requestError) {
        // Keep the key: the server may have committed before the response was lost.
        setSubmitError(requestError?.message || 'The request outcome is unknown. Retry this same reservation to safely check its result.');
        setRefreshKey((k) => k + 1);
        return;
      }

      if (error) {
        // Keep the key so a retry cannot create a second reservation.
        setSubmitError(error.message || 'Unable to complete your reservation. Please try again.');
        setRefreshKey((k) => k + 1);
        return;
      }

      const row = Array.isArray(data) ? data[0] : data;
      if (!row || !row.reference) {
        setSubmitError('The reservation result could not be read. Retry the same reservation to safely check its result.');
        return;
      }

      const confirmedReservation = {
        reference: row.reference,
        reservation_date: row.reservation_date || form.reservationDate,
        reservation_time: row.reservation_time || form.reservationTime,
        party_size: row.party_size || Number(form.partySize),
        status: row.status || 'pending',
        full_name: form.fullName.trim(),
        email: form.email.trim(),
      };

      // The database returned the saved booking; the next booking needs a new key.
      idempotencyRef.current = null;
      setConfirmation(confirmedReservation);
      setForm(initialForm);
      setSlots([]);

      // Email delivery is separate from reservation creation.
      setEmailNotice('Sending confirmation email…');
      try {
        const emailResult = await sendBookingReceivedEmail({
          reference: confirmedReservation.reference,
          email: confirmedReservation.email,
        });
        if (emailResult?.email_sent) {
          setEmailNotice('A confirmation email was accepted by the email provider.');
        } else {
          setEmailNotice('Your reservation was saved, but the confirmation email could not be confirmed. Please keep your booking reference.');
        }
      } catch {
        setEmailNotice('Your reservation was saved, but the confirmation email could not be sent. Please keep your booking reference.');
      }
    } finally {
      setSubmitting(false);
      submitLockRef.current = false;
    }
  };

  if (confirmation) {
    return (
      <main className="reservation-demo">
        <div className="reservation-demo-inner">
          <a className="reservation-demo-back" href="/">← Back to Noema</a>
          <p className="reservation-demo-eyebrow">NOEMA GREEK GASTROBAR Â· CHICAGO</p>
          <h1 className="reservation-demo-title">Reservation Received</h1>
          <p className="reservation-demo-lead">
            Thank you, {confirmation.full_name.split(/\s+/)[0]}. Your request has been recorded. A confirmation will follow after review.
          </p>

          <div className="reservation-demo-card" aria-label="Reservation confirmation">
            <div className="res-confirmation-ref">
              <span className="reservation-demo-label">Booking Reference</span>
              <p className="res-confirmation-ref-value">{confirmation.reference}</p>
            </div>
            <div className="reservation-demo-grid res-confirmation-grid">
              <div className="reservation-demo-field">
                <span className="reservation-demo-label">Date</span>
                <p className="reservation-demo-value">{formatLongDate(confirmation.reservation_date)}</p>
              </div>
              <div className="reservation-demo-field">
                <span className="reservation-demo-label">Time</span>
                <p className="reservation-demo-value">{formatTime(confirmation.reservation_time)}</p>
              </div>
              <div className="reservation-demo-field">
                <span className="reservation-demo-label">Guests</span>
                <p className="reservation-demo-value">{confirmation.party_size} {Number(confirmation.party_size) === 1 ? 'guest' : 'guests'}</p>
              </div>
              <div className="reservation-demo-field">
                <span className="reservation-demo-label">Status</span>
                <p className="reservation-demo-value res-status-pill">{confirmation.status}</p>
              </div>
            </div>
            <div className="reservation-demo-cta">
              <p className="reservation-demo-cta-text">
                We’ll contact you at <span className="res-inline-em">{confirmation.email}</span> if any details need confirmation.
              </p>
              {emailNotice && <p className="reservation-demo-secure-note" role="status">{emailNotice}</p>}
              <button type="button" className="button-primary reservation-demo-cta-button" onClick={() => { idempotencyRef.current = null; setConfirmation(null); setSubmitError(''); setErrors({}); setEmailNotice(''); }}>
                Make Another Reservation
              </button>
              <p className="reservation-demo-secure-note">
                Please keep your booking reference for your records.
              </p>
            </div>
          </div>

          <p className="reservation-demo-footnote">
            Personal portfolio concept project. Not an official NOEMA website or partnership.
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="reservation-demo">
      <div className="reservation-demo-inner">
        <a className="reservation-demo-back" href="/">← Back to Noema</a>
        <p className="reservation-demo-eyebrow">NOEMA GREEK GASTROBAR Â· CHICAGO</p>
        <h1 className="reservation-demo-title">Reserve a Table</h1>
        <p className="reservation-demo-lead">
          Join us for an evening shaped by Aegean flavor, warm hospitality, and the spirit of gathering.
          Select your date and time, and we’ll take care of the rest.
        </p>

        <div className="reservation-demo-card" aria-label="Reservation form">
          <div className="reservation-demo-grid">
            <div className="reservation-demo-field">
              <span className="reservation-demo-label">Restaurant</span>
              <p className="reservation-demo-value">Noema Greek Gastrobar</p>
            </div>
            <div className="reservation-demo-field">
              <span className="reservation-demo-label">Address</span>
              <p className="reservation-demo-value">
                125 W Kinzie Street<br />Chicago, IL 60654
              </p>
            </div>
            <div className="reservation-demo-field">
              <span className="reservation-demo-label">Hours</span>
              <p className="reservation-demo-value">
                Mon–Thu: 4 PM–10 PM<br />
                Fri–Sat: 4 PM–11 PM<br />
                Sunday: 12 PM–9 PM
              </p>
            </div>
            <div className="reservation-demo-field">
              <span className="reservation-demo-label">Contact</span>
              <p className="reservation-demo-value">
                <a className="reservation-demo-link" href="tel:+13125550147">+1 (312) 555-0147</a><br />
                <a className="reservation-demo-link" href="mailto:hello@noema-demo.example">hello@noema-demo.example</a>
              </p>
            </div>
          </div>

          {!isSupabaseConfigured && (
            <div className="res-notice res-notice-warning" role="status">
              Reservation system is not configured yet. Add Supabase environment variables and apply the database migration before accepting bookings.
            </div>
          )}

          <form className="res-form" onSubmit={onSubmit} noValidate>
            <div className="res-form-block">
              <div className="res-form-block-head">
                <span className="reservation-demo-label">Reservation Details</span>
                <p className="res-form-block-sub">Choose your date, party size, and an available time.</p>
              </div>

              <div className="res-booking-layout">
                <div className="res-calendar-wrap">
                  <label className="res-field-label" id="date-label">Date</label>
                  <Calendar selectedDate={form.reservationDate} onSelect={onDateSelect} minDate={minDate} maxDate={maxDate} />
                  {errors.reservationDate && <p className="res-field-error" role="alert">{errors.reservationDate}</p>}
                </div>

                <div className="res-slots-wrap">
                  <div className="res-field">
                    <label className="res-field-label" htmlFor="partySize">Number of Guests</label>
                    <select id="partySize" className="res-input res-select" value={form.partySize} onChange={onChange('partySize')}>
                      {GUEST_OPTIONS.map((n) => (
                        <option key={n} value={n}>{n} {n === 1 ? 'Guest' : 'Guests'}</option>
                      ))}
                    </select>
                    {errors.partySize && <p className="res-field-error" role="alert">{errors.partySize}</p>}
                  </div>

                  <div className="res-field">
                    <span className="res-field-label" id="time-label">Available Time</span>
                    <p className="res-field-hint">
                      {form.reservationDate ? `Showing availability for ${formatLongDate(form.reservationDate)}.` : 'Select a date to see available times.'}
                    </p>
                    {slotsLoading && <p className="res-slots-status" aria-live="polite">Checking availability…</p>}
                    {!slotsLoading && slotsError && <p className="res-slots-status res-slots-status-error" aria-live="polite">{slotsError}</p>}
                    {!slotsLoading && !slotsError && slots.length > 0 && (
                      <div className="res-slots" role="radiogroup" aria-labelledby="time-label">
                        {slots.map((slot) => {
                          const value = slot.slot_time.slice(0, 5);
                          const selected = form.reservationTime === value;
                          return (
                            <button
                              key={value}
                              type="button"
                              role="radio"
                              aria-checked={selected}
                              className={`res-slot ${selected ? 'is-selected' : ''}`}
                              onClick={() => { setForm((prev) => ({ ...prev, reservationTime: value })); setErrors((prev) => ({ ...prev, reservationTime: '' })); setSubmitError(''); }}
                            >
                              {slot.label || formatTime(value)}
                            </button>
                          );
                        })}
                      </div>
                    )}
                    {errors.reservationTime && <p className="res-field-error" role="alert">{errors.reservationTime}</p>}
                  </div>
                </div>
              </div>
            </div>

            <div className="res-form-block">
              <div className="res-form-block-head">
                <span className="reservation-demo-label">Your Details</span>
                <p className="res-form-block-sub">We’ll use this information to confirm your reservation.</p>
              </div>

              <div className="res-fields-grid">
                <div className="res-field">
                  <label className="res-field-label" htmlFor="fullName">Full Name</label>
                  <input id="fullName" className="res-input" type="text" autoComplete="name" value={form.fullName} onChange={onChange('fullName')} maxLength={120} required />
                  {errors.fullName && <p className="res-field-error" role="alert">{errors.fullName}</p>}
                </div>
                <div className="res-field">
                  <label className="res-field-label" htmlFor="email">Email</label>
                  <input id="email" className="res-input" type="email" autoComplete="email" value={form.email} onChange={onChange('email')} maxLength={254} required />
                  {errors.email && <p className="res-field-error" role="alert">{errors.email}</p>}
                </div>
                <div className="res-field">
                  <label className="res-field-label" htmlFor="phone">Phone Number</label>
                  <input id="phone" className="res-input" type="tel" autoComplete="tel" value={form.phone} onChange={onChange('phone')} maxLength={40} required />
                  {errors.phone && <p className="res-field-error" role="alert">{errors.phone}</p>}
                </div>
                <div className="res-field res-field-full">
                  <label className="res-field-label" htmlFor="specialRequests">Special Requests <span className="res-optional">(optional)</span></label>
                  <textarea id="specialRequests" className="res-input res-textarea" value={form.specialRequests} onChange={onChange('specialRequests')} maxLength={500} rows={4} placeholder="Allergies, celebrations, seating preferences…" />
                  <div className="res-field-meta">
                    {errors.specialRequests ? <p className="res-field-error" role="alert">{errors.specialRequests}</p> : <span />}
                    <span className="res-char-count">{form.specialRequests.length}/500</span>
                  </div>
                </div>
              </div>
            </div>

            {submitError && <div className="res-notice res-notice-error" role="alert">{submitError}</div>}

            <div className="res-submit-row">
              <button type="submit" className="button-primary res-submit" disabled={submitting}>
                {submitting ? 'Requesting Reservation…' : 'Request Reservation'}
              </button>
              <p className="reservation-demo-secure-note res-submit-note">
                Availability is confirmed at submission. Your booking reference is shown after a successful reservation.
              </p>
            </div>
          </form>
        </div>

        <p className="reservation-demo-footnote">
          Personal portfolio concept project. Not an official NOEMA website or partnership.
        </p>
      </div>
    </main>
  );
};
