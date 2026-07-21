-- =============================================================
-- Full Booking Lifecycle + Live GPS Tracking + Payments/Invoices
-- Run this in your Supabase SQL Editor AFTER:
--   schema.sql, db/create_tracking_process.sql, db/add_checkin_location.sql,
--   db/create_ratings_table.sql
-- =============================================================
--
-- Extends the existing execution lifecycle:
--   accepted -> in_progress -> pending_confirmation -> completed
-- into the full flow:
--   accepted -> on_the_way -> arrived -> in_progress -> pending_confirmation
--            -> completed -> payment_completed -> closed
--   (+ cancelled / disputed as stop states, unchanged)
--
-- NOTE: This widens the existing `tracking_status` CHECK constraint.
-- No existing rows are affected (all previous values remain valid).

BEGIN;

-- 1. Widen tracking_status to the full lifecycle -----------------------
ALTER TABLE public.applications DROP CONSTRAINT IF EXISTS applications_tracking_status_check;
ALTER TABLE public.applications ADD CONSTRAINT applications_tracking_status_check
  CHECK (tracking_status IN (
    'accepted',
    'on_the_way',
    'arrived',
    'in_progress',
    'pending_confirmation',
    'completed',
    'payment_completed',
    'closed',
    'cancelled',
    'disputed'
  ));

-- 2. New timestamps + GPS check-ins for the new stages ------------------
ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS on_the_way_at TIMESTAMPTZ;
ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS arrived_at TIMESTAMPTZ;
ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS closed_at TIMESTAMPTZ;
ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS arrived_lat DOUBLE PRECISION;
ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS arrived_lng DOUBLE PRECISION;

-- 3. Cost fields on the application (a booking = an accepted application) --
ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS final_cost NUMERIC(12,2);
ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS platform_fee NUMERIC(12,2) DEFAULT 0;
ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS tax_amount NUMERIC(12,2) DEFAULT 0;
ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS payment_status TEXT DEFAULT 'unpaid'
  CHECK (payment_status IN ('unpaid','processing','paid','failed','refunded'));

-- 4. Cached coordinates on jobs, so the map has a destination -----------
--    (Geocoded lazily on the client the first time the live-tracking map
--    is opened for a job that doesn't have coordinates yet.)
ALTER TABLE public.jobs ADD COLUMN IF NOT EXISTS job_lat DOUBLE PRECISION;
ALTER TABLE public.jobs ADD COLUMN IF NOT EXISTS job_lng DOUBLE PRECISION;

COMMIT;

-- =============================================================
-- 5. Live GPS location table (one live row per active booking)
-- =============================================================
BEGIN;

CREATE TABLE IF NOT EXISTS public.worker_live_locations (
  application_id BIGINT PRIMARY KEY REFERENCES public.applications(id) ON DELETE CASCADE,
  worker_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  accuracy DOUBLE PRECISION,
  heading DOUBLE PRECISION,
  speed DOUBLE PRECISION,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.worker_live_locations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Participants can view live location" ON public.worker_live_locations;
CREATE POLICY "Participants can view live location"
  ON public.worker_live_locations FOR SELECT
  USING (
    worker_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.applications a
      JOIN public.jobs j ON j.id = a.job_id
      WHERE a.id = worker_live_locations.application_id AND j.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Worker can upsert own live location" ON public.worker_live_locations;
CREATE POLICY "Worker can upsert own live location"
  ON public.worker_live_locations FOR INSERT
  WITH CHECK (worker_id = auth.uid());

DROP POLICY IF EXISTS "Worker can update own live location" ON public.worker_live_locations;
CREATE POLICY "Worker can update own live location"
  ON public.worker_live_locations FOR UPDATE
  USING (worker_id = auth.uid());

DROP POLICY IF EXISTS "Worker can delete own live location" ON public.worker_live_locations;
CREATE POLICY "Worker can delete own live location"
  ON public.worker_live_locations FOR DELETE
  USING (worker_id = auth.uid());

ALTER PUBLICATION supabase_realtime ADD TABLE worker_live_locations;

COMMIT;

-- =============================================================
-- 6. Payments + Invoices
-- =============================================================
BEGIN;

CREATE TABLE IF NOT EXISTS public.payments (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  application_id BIGINT NOT NULL REFERENCES public.applications(id) ON DELETE CASCADE,
  job_id BIGINT REFERENCES public.jobs(id) ON DELETE CASCADE,
  payer_id UUID NOT NULL REFERENCES auth.users(id),   -- the hirer/customer
  payee_id UUID NOT NULL REFERENCES auth.users(id),   -- the worker
  amount NUMERIC(12,2) NOT NULL,
  platform_fee NUMERIC(12,2) DEFAULT 0,
  tax_amount NUMERIC(12,2) DEFAULT 0,
  currency TEXT DEFAULT 'INR',
  method TEXT, -- 'upi' | 'card' | 'netbanking' | 'wallet' | 'cash'
  razorpay_order_id TEXT,
  razorpay_payment_id TEXT,
  razorpay_signature TEXT,
  status TEXT DEFAULT 'created' CHECK (status IN ('created','processing','paid','failed','refunded')),
  invoice_number TEXT UNIQUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  paid_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_payments_application_id ON public.payments(application_id);
CREATE INDEX IF NOT EXISTS idx_payments_payer_id ON public.payments(payer_id);
CREATE INDEX IF NOT EXISTS idx_payments_payee_id ON public.payments(payee_id);

ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Participants can view their payments" ON public.payments;
CREATE POLICY "Participants can view their payments"
  ON public.payments FOR SELECT
  USING (payer_id = auth.uid() OR payee_id = auth.uid());

-- Inserts/updates to payments only happen from the Supabase Edge Functions
-- (using the service role key), never directly from the browser, so there
-- are intentionally no INSERT/UPDATE policies for regular users here.

ALTER PUBLICATION supabase_realtime ADD TABLE payments;

-- Simple sequential invoice numbers: INV-000001, INV-000002, ...
CREATE SEQUENCE IF NOT EXISTS public.invoice_number_seq;
CREATE OR REPLACE FUNCTION public.next_invoice_number()
RETURNS TEXT AS $$
  SELECT 'INV-' || LPAD(nextval('public.invoice_number_seq')::TEXT, 6, '0');
$$ LANGUAGE SQL;

COMMIT;
