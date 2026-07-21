-- =============================================================
-- Route History + Bank Linking + Withdrawal Approvals + Backup Log
-- Run in the Supabase SQL Editor AFTER wallet_admin_avatar.sql
-- =============================================================

-- =============================================================
-- 1. Route History (every GPS point, not just the latest)
-- =============================================================
BEGIN;

CREATE TABLE IF NOT EXISTS public.worker_routes (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  application_id BIGINT NOT NULL REFERENCES public.applications(id) ON DELETE CASCADE,
  job_id BIGINT REFERENCES public.jobs(id) ON DELETE CASCADE,
  worker_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  speed DOUBLE PRECISION,
  heading DOUBLE PRECISION,
  accuracy DOUBLE PRECISION,
  recorded_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_worker_routes_application_id ON public.worker_routes(application_id, recorded_at);

ALTER TABLE public.worker_routes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Participants can view route history" ON public.worker_routes;
CREATE POLICY "Participants can view route history"
  ON public.worker_routes FOR SELECT
  USING (
    worker_id = auth.uid()
    OR public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.applications a
      JOIN public.jobs j ON j.id = a.job_id
      WHERE a.id = worker_routes.application_id AND j.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Worker can log own route points" ON public.worker_routes;
CREATE POLICY "Worker can log own route points"
  ON public.worker_routes FOR INSERT
  WITH CHECK (worker_id = auth.uid());

ALTER PUBLICATION supabase_realtime ADD TABLE worker_routes;

COMMIT;

-- =============================================================
-- 2. Bank Account Linking
-- =============================================================
BEGIN;

CREATE TABLE IF NOT EXISTS public.bank_accounts (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  account_holder_name TEXT NOT NULL,
  bank_name TEXT NOT NULL,
  account_number TEXT NOT NULL,
  ifsc_code TEXT,
  upi_id TEXT,
  is_primary BOOLEAN DEFAULT FALSE,
  is_verified BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_bank_accounts_user_id ON public.bank_accounts(user_id);

ALTER TABLE public.bank_accounts ENABLE ROW LEVEL SECURITY;

-- Only the owner (or an admin, for payout processing) can ever see full details.
DROP POLICY IF EXISTS "User can manage own bank accounts" ON public.bank_accounts;
CREATE POLICY "User can manage own bank accounts"
  ON public.bank_accounts FOR ALL
  USING (user_id = auth.uid() OR public.is_admin())
  WITH CHECK (user_id = auth.uid());

COMMIT;

-- =============================================================
-- 3. Withdrawals with admin approval workflow
-- =============================================================
BEGIN;

CREATE TABLE IF NOT EXISTS public.withdrawals (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  bank_account_id UUID REFERENCES public.bank_accounts(id),
  amount NUMERIC(12,2) NOT NULL CHECK (amount > 0),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','paid')),
  transaction_id UUID REFERENCES public.transactions(id),
  admin_note TEXT,
  requested_at TIMESTAMPTZ DEFAULT NOW(),
  reviewed_at TIMESTAMPTZ,
  reviewed_by UUID REFERENCES auth.users(id),
  paid_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_withdrawals_user_id ON public.withdrawals(user_id);
CREATE INDEX IF NOT EXISTS idx_withdrawals_status ON public.withdrawals(status);

ALTER TABLE public.withdrawals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "User can view own withdrawals" ON public.withdrawals;
CREATE POLICY "User can view own withdrawals"
  ON public.withdrawals FOR SELECT
  USING (user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "Admin can update withdrawals" ON public.withdrawals;
CREATE POLICY "Admin can update withdrawals"
  ON public.withdrawals FOR UPDATE
  USING (public.is_admin());

ALTER PUBLICATION supabase_realtime ADD TABLE withdrawals;

-- Replaces the old single-argument version so there's no ambiguity.
DROP FUNCTION IF EXISTS public.request_withdrawal(NUMERIC);

-- Replaces the old request_withdrawal(): now requires a linked bank account
-- and creates a row in `withdrawals` (pending admin approval) alongside the
-- existing wallet debit/transaction ledger entry.
CREATE OR REPLACE FUNCTION public.request_withdrawal(amount NUMERIC, p_bank_account_id UUID)
RETURNS public.withdrawals
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  current_balance NUMERIC;
  new_balance NUMERIC;
  txn public.transactions;
  wd public.withdrawals;
BEGIN
  IF amount IS NULL OR amount <= 0 THEN
    RAISE EXCEPTION 'Withdrawal amount must be positive.';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.bank_accounts WHERE id = p_bank_account_id AND user_id = auth.uid()) THEN
    RAISE EXCEPTION 'Bank account not found for this user.';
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

  INSERT INTO public.withdrawals (user_id, bank_account_id, amount, status, transaction_id)
  VALUES (auth.uid(), p_bank_account_id, amount, 'pending', txn.id)
  RETURNING * INTO wd;

  RETURN wd;
END;
$$;

COMMIT;

-- =============================================================
-- 4. Backup validation log (admin-visible record of export/restore checks)
-- =============================================================
BEGIN;

CREATE TABLE IF NOT EXISTS public.backup_log (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  run_by UUID REFERENCES auth.users(id),
  backup_type TEXT NOT NULL CHECK (backup_type IN ('export','restore_check')),
  tables_included TEXT[],
  row_counts JSONB,
  status TEXT NOT NULL DEFAULT 'success' CHECK (status IN ('success','failed')),
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.backup_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admin can view backup log" ON public.backup_log;
CREATE POLICY "Admin can view backup log"
  ON public.backup_log FOR SELECT
  USING (public.is_admin());

DROP POLICY IF EXISTS "Admin can insert backup log" ON public.backup_log;
CREATE POLICY "Admin can insert backup log"
  ON public.backup_log FOR INSERT
  WITH CHECK (public.is_admin());

COMMIT;

-- =============================================================
-- 5. Admin visibility into the activity timeline (application_status_history)
-- =============================================================
BEGIN;

DROP POLICY IF EXISTS "Admins can view all status history" ON public.application_status_history;
CREATE POLICY "Admins can view all status history" ON public.application_status_history FOR SELECT
  USING (public.is_admin());

COMMIT;
