-- =============================================
-- SQL Migration: Full System Upgrade
-- Run this in your Supabase SQL Editor
-- =============================================

-- 1. Upgrade Conversations Table
ALTER TABLE conversations ADD COLUMN IF NOT EXISTS last_message TEXT;
ALTER TABLE conversations ADD COLUMN IF NOT EXISTS last_message_at TIMESTAMPTZ DEFAULT NOW();
ALTER TABLE conversations ADD COLUMN IF NOT EXISTS unread_count_worker INTEGER DEFAULT 0;
ALTER TABLE conversations ADD COLUMN IF NOT EXISTS unread_count_employer INTEGER DEFAULT 0;

-- Ensure uniqueness constraint on (job_id, worker_id, employer_id)
ALTER TABLE conversations DROP CONSTRAINT IF EXISTS unique_job_worker_employer;
ALTER TABLE conversations ADD CONSTRAINT unique_job_worker_employer UNIQUE (job_id, worker_id, employer_id);

-- 2. Upgrade Messages Table
ALTER TABLE messages ADD COLUMN IF NOT EXISTS receiver_id UUID;
ALTER TABLE messages ADD COLUMN IF NOT EXISTS is_seen BOOLEAN DEFAULT FALSE;

-- 3. Create Notifications Table (safe — does nothing if already exists)
CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT NOT NULL, -- 'application_received' | 'worker_accepted' | 'worker_rejected' | 'new_message'
  reference_id TEXT,  -- e.g., job_id or conversation_id
  is_read BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index for fast unread queries per user
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user_unread ON notifications(user_id, is_read);

-- 4. Add worker profile fields
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS phone TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS address TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS profession TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS experience TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS profile_completed BOOLEAN DEFAULT FALSE;

-- 5. Enable Realtime Replication
ALTER PUBLICATION supabase_realtime ADD TABLE conversations;
ALTER PUBLICATION supabase_realtime ADD TABLE messages;
ALTER PUBLICATION supabase_realtime ADD TABLE notifications;

-- 6. Create Saved Jobs Table
CREATE TABLE IF NOT EXISTS public.saved_jobs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  job_id BIGINT NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE (user_id, job_id)
);

-- Enable RLS
ALTER TABLE public.saved_jobs ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if any to avoid conflicts
DROP POLICY IF EXISTS "Users can view their own saved jobs" ON public.saved_jobs;
DROP POLICY IF EXISTS "Users can insert their own saved jobs" ON public.saved_jobs;
DROP POLICY IF EXISTS "Users can delete their own saved jobs" ON public.saved_jobs;

-- Add RLS Policies
CREATE POLICY "Users can view their own saved jobs" 
  ON public.saved_jobs FOR SELECT 
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own saved jobs" 
  ON public.saved_jobs FOR INSERT 
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete their own saved jobs" 
  ON public.saved_jobs FOR DELETE 
  USING (auth.uid() = user_id);
