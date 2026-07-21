-- =============================================
-- Worker Check-In Location
-- Run this in your Supabase SQL Editor (after create_tracking_process.sql)
-- =============================================
-- Captures a one-time GPS snapshot of the worker's location at the moment
-- they click "Start Work", so the employer can see where the worker was
-- when the job began.

BEGIN;

ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS checkin_lat DOUBLE PRECISION;
ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS checkin_lng DOUBLE PRECISION;
ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS checkin_accuracy DOUBLE PRECISION;

COMMIT;
