# Phase 8 — Reservation Platform (Architecture / Setup)

## Status
- **Batch A (artifacts):** complete in repo (schema/RPC/RLS migration, env template, docs).
- **Batch B (customer booking UI):** complete in code; not live-tested against real Supabase.
- **Batch C (admin auth/dashboard):** complete in code; not live-tested against real Supabase/admin user.
- **Batch D (email notifications):** implemented in code (Edge Function + frontend wiring + email-event migration). **Not live-tested** (no Resend key/domain, no deployed Edge Function, no real Supabase project).
- **Not completed / not connected:** real Supabase project, applied migrations, real admin user, Resend domain/verified sender, deployed Edge Function secrets, Vercel env/rewrites, end-to-end real-service tests. Do not claim production-ready/live until those pass.

## Architecture (implemented direction)

### Frontend (Vite/React, existing cinematic site preserved)
- `/reservations` — customer booking UI (Batch B): calendar/date picker, party size, live availability, booking form, confirmation state. Calls Supabase RPCs (`get_available_time_slots`, `create_reservation`) using the public anon key.
- `/admin/login` — Supabase Auth sign-in (Batch C).
- `/admin` — protected admin dashboard (Batch C). Reads/manages reservations through authenticated Supabase session + RLS-protected tables/RPC.
- Existing cinematic homepage remains unchanged.

### Backend / data authority
- **Supabase Postgres** is the source of truth.
- Public booking creation uses `public.create_reservation(...)` **SECURITY DEFINER RPC** (atomic): validates input, checks booking window/cutoff, locks active slot reservations (`FOR UPDATE`), enforces capacity, inserts `pending` reservation, returns only reference/status/date/time/party size.
- Public availability uses `public.get_available_time_slots(...)` (aggregate only, no PII).
- Admin status changes use `public.admin_update_reservation_status(...)` (server-side `is_admin()` check).
- Client-side checks are UX only; DB/RPC is final authority.

### Tables (migration)
- `reservations` — customer booking records, unique `reference`, status constraint (`pending|confirmed|rejected|cancelled`), timestamps, email tracking fields.
- `restaurant_settings` — singleton config (timezone, max party size, covers/slot, booking window, cutoff, accepting flag).
- `time_slots` — configurable active service slots/capacity.
- `admin_users` — maps Supabase Auth users to admin roles (no public registration).

### Security
- RLS enabled on all tables.
- **No public SELECT/INSERT/UPDATE/DELETE on `reservations`**. Public can only execute booking/availability RPCs.
- `time_slots` and `restaurant_settings` are publicly readable (non-sensitive).
- `admin_users` readable only by the authenticated admin for their own row.
- Admin table management policies require `public.is_admin()`.
- Service role / Resend keys are server-only (never in frontend).

### Email (Batch D)
- Supabase Edge Function (or equivalent secure server runtime) sends Resend emails on booking received/confirmed/rejected/cancelled.
- Email send status recorded on reservation; UI must not claim email sent unless provider accepts.

## Setup

### 1) Supabase project
1. Create a Supabase project.
2. In Project Settings > API, copy Project URL and anon public key.
3. Do **not** place service role key in frontend env.

### 2) Database migrations
1. Open Supabase SQL Editor (or use Supabase CLI).
2. Run `supabase/migrations/202604150001_phase8_reservation_platform.sql`.
3. Verify tables/functions/policies exist:
   - Tables: `admin_users`, `restaurant_settings`, `time_slots`, `reservations`
   - Functions: `create_reservation`, `get_available_time_slots`, `admin_update_reservation_status`, `is_admin`

### 3) Admin account (no public registration)
1. In Supabase Auth, create an admin user (email/password) manually.
2. Copy the Auth user UUID.
3. Insert an admin mapping row (SQL Editor, service role context):
   ```sql
   insert into public.admin_users (auth_user_id, email, full_name, role, is_active)
   values ('<AUTH_USER_UUID>', '<ADMIN_EMAIL>', 'Noema Admin', 'admin', true);
   ```
4. Confirm login works at `/admin/login` (after Batch C UI exists).

### 4) Environment configuration
1. Copy `.env.example` to `.env` (local only).
2. Set:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
3. Server-only (Edge Function / deployment secrets, not frontend):
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `SUPABASE_ANON_KEY` (available by default in Supabase Edge Functions; used for admin JWT verification)
   - `RESEND_API_KEY`
   - `RESERVATION_FROM_EMAIL` (verified sender, e.g. `Noema Reservations <reservations@yourdomain.com>`)
   - `RESERVATION_REPLY_TO` (optional)
   - `ADMIN_EMAIL` (setup reference)

### 5) Resend / Edge Function
1. Create Resend account/API key.
2. Verify sending domain (required for production deliverability).
3. Store `RESEND_API_KEY` and sender env vars as Supabase Edge Function secrets.
4. Deploy Edge Function: `supabase/functions/send-reservation-email`.
5. Apply migration `supabase/migrations/202604150002_phase8_reservation_email_events.sql` before using email delivery.
6. Real delivery test required before claiming email works.

### 6) Vercel deployment
1. Deploy the Vite app to Vercel.
2. Add frontend env vars (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`).
3. Ensure SPA rewrites serve `index.html` for `/reservations`, `/admin`, `/admin/login` (or generate static entries as needed).
4. Add server-side secrets only to server/Edge Function environment (never Vite frontend).
5. Run real end-to-end tests against the deployed environment.

## Remaining
- Batch E: security audit, real-service tests, production deployment verification (after real Supabase/Resend credentials and deployment).
