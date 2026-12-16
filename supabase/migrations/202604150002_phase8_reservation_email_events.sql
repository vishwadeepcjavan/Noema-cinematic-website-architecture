-- NOEMA Phase 8 Batch D: reservation email delivery tracking / idempotency
-- Additive migration. Does NOT modify 202604150001.

begin;

create table if not exists public.reservation_email_events (
  id uuid primary key default gen_random_uuid(),
  reservation_id uuid not null references public.reservations(id) on delete cascade,
  event_type text not null check (event_type in ('booking_received', 'reservation_confirmed', 'reservation_rejected', 'reservation_cancelled')),
  recipient_email text not null,
  subject text not null,
  provider text not null default 'resend',
  provider_message_id text,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'failed', 'skipped')),
  attempt_count integer not null default 0 check (attempt_count >= 0),
  last_error text,
  provider_response jsonb,
  idempotency_key text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  accepted_at timestamptz,
  sent_at timestamptz,
  unique (reservation_id, event_type),
  unique (idempotency_key)
);

create index if not exists reservation_email_events_reservation_id_idx
  on public.reservation_email_events(reservation_id, created_at desc);
create index if not exists reservation_email_events_status_idx
  on public.reservation_email_events(status, created_at desc);

drop trigger if exists trg_reservation_email_events_updated_at on public.reservation_email_events;
create trigger trg_reservation_email_events_updated_at
before update on public.reservation_email_events
for each row execute function public.set_updated_at();

alter table public.reservation_email_events enable row level security;

-- Admins can read email delivery records for support/debugging.
drop policy if exists "reservation_email_events_admin_select" on public.reservation_email_events;
create policy "reservation_email_events_admin_select"
on public.reservation_email_events
for select
to authenticated
using (public.is_admin());

-- No public/anon/authenticated insert/update/delete policies.
-- Edge Function uses service role (bypasses RLS) for writes.

comment on table public.reservation_email_events is 'Tracks reservation email delivery attempts/events. Written by server-side Edge Function only.';
comment on column public.reservation_email_events.status is 'pending=attempt in progress/queued, accepted=provider accepted, failed=provider/request failed, skipped=intentionally not sent.';

commit;
