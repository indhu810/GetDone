-- =============================================
-- Tracking Process (Job Execution Lifecycle)
-- Run this in your Supabase SQL Editor
-- =============================================
-- Adds an execution-stage tracker to `applications` (separate from the
-- review-outcome `status` column: pending/selected/rejected).
--
-- Lifecycle:
--   accepted -> in_progress -> pending_confirmation -> completed
--   accepted | in_progress -> cancelled
--   in_progress | pending_confirmation -> disputed
--   disputed -> completed | cancelled

BEGIN;

-- 1. Tracking columns on applications
ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS tracking_status TEXT
  CHECK (tracking_status IN ('accepted','in_progress','pending_confirmation','completed','cancelled','disputed'));
ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS accepted_at TIMESTAMPTZ;
ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS started_at TIMESTAMPTZ;
ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS completion_requested_at TIMESTAMPTZ;
ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ;
ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ;
ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS cancelled_by UUID REFERENCES auth.users(id);
ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS cancel_reason TEXT;
ALTER TABLE public.applications ADD COLUMN IF NOT EXISTS dispute_reason TEXT;

CREATE INDEX IF NOT EXISTS idx_applications_tracking_status ON public.applications(tracking_status);

-- 2. Full audit trail of every stage change
CREATE TABLE IF NOT EXISTS public.application_status_history (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  application_id BIGINT NOT NULL REFERENCES public.applications(id) ON DELETE CASCADE,
  job_id BIGINT REFERENCES public.jobs(id) ON DELETE CASCADE,
  from_status TEXT,
  to_status TEXT NOT NULL,
  changed_by UUID REFERENCES auth.users(id),
  note TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ash_application_id ON public.application_status_history(application_id);
CREATE INDEX IF NOT EXISTS idx_ash_job_id ON public.application_status_history(job_id);

-- 3. RLS: only the client (job owner) or the worker (applicant) on that
--    application may read or write its history rows.
ALTER TABLE public.application_status_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Participants can view status history" ON public.application_status_history;
CREATE POLICY "Participants can view status history"
  ON public.application_status_history FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.applications a
      JOIN public.jobs j ON j.id = a.job_id
      WHERE a.id = application_status_history.application_id
        AND (a.user_id = auth.uid() OR j.user_id = auth.uid())
    )
  );

DROP POLICY IF EXISTS "Participants can insert status history" ON public.application_status_history;
CREATE POLICY "Participants can insert status history"
  ON public.application_status_history FOR INSERT
  WITH CHECK (
    changed_by = auth.uid() AND
    EXISTS (
      SELECT 1 FROM public.applications a
      JOIN public.jobs j ON j.id = a.job_id
      WHERE a.id = application_status_history.application_id
        AND (a.user_id = auth.uid() OR j.user_id = auth.uid())
    )
  );

-- 4. Realtime so both parties see stage changes live
ALTER PUBLICATION supabase_realtime ADD TABLE application_status_history;

COMMIT;
