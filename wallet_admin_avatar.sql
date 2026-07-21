-- =============================================================
-- Wallet + Admin Role + Avatar Storage
-- Run in the Supabase SQL Editor after full_lifecycle_gps_payments.sql
-- =============================================================

BEGIN;

-- 1. Make sure profiles has the columns we depend on ---------------------
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS avatar_url TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS role TEXT DEFAULT 'worker';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS is_banned BOOLEAN DEFAULT FALSE;

-- Allow 'admin' as a role value (widen any existing CHECK constraint).
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_role_check;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_role_check
  CHECK (role IN ('worker', 'customer', 'admin'));

-- Security-definer helper so RLS policies can check "is this user an admin"
-- without recursively querying profiles under its own RLS.
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE SQL SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin'
  );
$$;

-- To make your own account an admin, run (one-time, replace the email):
--   UPDATE public.profiles SET role = 'admin' WHERE email = 'you@example.com';

COMMIT;

-- =============================================================
-- 2. Wallet + Transactions
-- =============================================================
BEGIN;

CREATE TABLE IF NOT EXISTS public.wallets (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  balance NUMERIC(12,2) NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.transactions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('credit', 'debit')),
  amount NUMERIC(12,2) NOT NULL CHECK (amount > 0),
  balance_after NUMERIC(12,2) NOT NULL,
  reference_type TEXT, -- 'payment' | 'withdrawal' | 'adjustment'
  reference_id TEXT,
  status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('pending','completed','failed')),
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_transactions_user_id ON public.transactions(user_id);

ALTER TABLE public.wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "User can view own wallet" ON public.wallets;
CREATE POLICY "User can view own wallet" ON public.wallets FOR SELECT
  USING (user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "User can view own transactions" ON public.transactions;
CREATE POLICY "User can view own transactions" ON public.transactions FOR SELECT
  USING (user_id = auth.uid() OR public.is_admin());

-- No direct INSERT/UPDATE policies for regular users: wallet credits happen
-- from the verify-razorpay-payment Edge Function (service role); debits
-- (withdrawals) go through the request_withdrawal() function below.

ALTER PUBLICATION supabase_realtime ADD TABLE wallets;
ALTER PUBLICATION supabase_realtime ADD TABLE transactions;

-- Atomic "withdraw from my wallet" — simulated payout (no real bank transfer
-- is wired up yet; this just records the request and debits the balance).
-- A real payout integration (e.g. RazorpayX Payouts) can hook into rows
-- with status='pending' later without changing this function's contract.
CREATE OR REPLACE FUNCTION public.request_withdrawal(amount NUMERIC)
RETURNS public.transactions
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  current_balance NUMERIC;
  new_balance NUMERIC;
  txn public.transactions;
BEGIN
  IF amount IS NULL OR amount <= 0 THEN
    RAISE EXCEPTION 'Withdrawal amount must be positive.';
  END IF;

  SELECT balance INTO current_balance FROM public.wallets WHERE user_id = auth.uid() FOR UPDATE;
  IF current_balance IS NULL THEN
    RAISE EXCEPTION 'No wallet found.';
  END IF;
  IF current_balance < amount THEN
    RAISE EXCEPTION 'Insufficient balance.';
  END IF;

  new_balance := current_balance - amount;
  UPDATE public.wallets SET balance = new_balance, updated_at = NOW() WHERE user_id = auth.uid();

  INSERT INTO public.transactions (user_id, type, amount, balance_after, reference_type, status, description)
  VALUES (auth.uid(), 'debit', amount, new_balance, 'withdrawal', 'pending', 'Withdrawal requested')
  RETURNING * INTO txn;

  RETURN txn;
END;
$$;

COMMIT;

-- =============================================================
-- 3. Avatar storage bucket
-- =============================================================
BEGIN;

INSERT INTO storage.buckets (id, name, public)
VALUES ('avatars', 'avatars', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Avatar images are publicly readable" ON storage.objects;
CREATE POLICY "Avatar images are publicly readable"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'avatars');

DROP POLICY IF EXISTS "Users can upload their own avatar" ON storage.objects;
CREATE POLICY "Users can upload their own avatar"
  ON storage.objects FOR INSERT
  WITH CHECK (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "Users can update their own avatar" ON storage.objects;
CREATE POLICY "Users can update their own avatar"
  ON storage.objects FOR UPDATE
  USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "Users can delete their own avatar" ON storage.objects;
CREATE POLICY "Users can delete their own avatar"
  ON storage.objects FOR DELETE
  USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = auth.uid()::text);

COMMIT;

-- =============================================================
-- 4. Admin read access to everything (jobs, applications, payments)
-- =============================================================
BEGIN;

DROP POLICY IF EXISTS "Admins can view all profiles" ON public.profiles;
CREATE POLICY "Admins can view all profiles" ON public.profiles FOR SELECT
  USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can update any profile" ON public.profiles;
CREATE POLICY "Admins can update any profile" ON public.profiles FOR UPDATE
  USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can view all jobs" ON public.jobs;
CREATE POLICY "Admins can view all jobs" ON public.jobs FOR SELECT
  USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can delete any job" ON public.jobs;
CREATE POLICY "Admins can delete any job" ON public.jobs FOR DELETE
  USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can view all applications" ON public.applications;
CREATE POLICY "Admins can view all applications" ON public.applications FOR SELECT
  USING (public.is_admin());

DROP POLICY IF EXISTS "Admins can view all payments" ON public.payments;
CREATE POLICY "Admins can view all payments" ON public.payments FOR SELECT
  USING (public.is_admin());

COMMIT;
