-- Create ratings table for worker reviews
-- Run this in your Supabase SQL editor or psql connected to your DB

BEGIN;

CREATE TABLE IF NOT EXISTS public.ratings (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  job_id uuid NOT NULL,
  worker_id uuid NOT NULL,
  hirer_id uuid NOT NULL,
  rating integer NOT NULL CHECK (rating >= 1 AND rating <= 5),
  review text,
  created_at timestamptz DEFAULT now()
);

-- Ensure a hirer can rate a given job only once
CREATE UNIQUE INDEX IF NOT EXISTS ratings_job_hirer_unique ON public.ratings (job_id, hirer_id);

COMMIT;
