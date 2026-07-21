-- =============================================================
-- WITHDRAWAL WORKFLOW CHANGE: immediate deduction, not approval-based.
--
-- New behaviour:
--   - Wallet balance is deducted the moment the user SUBMITS a
--     withdrawal request (not when an admin reviews it).
--   - The admin can no longer move money at all. The admin can only:
--       PENDING -> COMPLETED  (confirms the bank transfer was sent;
--                               no balance/transaction change)
--       PENDING -> REJECTED   (only allowed while still pending;
--                               refunds the wallet with one CREDIT txn)
--   - Every debit/credit transaction stores balance_before,
--     balance_after, amount, description, created_at.
--   - Admins get a notification the moment a withdrawal is requested.
--
-- This file is safe to run whether your database currently has the
-- ORIGINAL request_withdrawal()/admin_review_withdrawal() functions,
-- or the approval-based versions from an earlier migration — it
-- replaces both functions outright with the versions below.
--
-- Run in the Supabase SQL Editor. No tables are dropped or recreated.
-- =============================================================

BEGIN;

-- -----------------------------------------------------------------------
-- 1. transactions: make sure balance_before exists (needed by every
--    debit/credit going forward; harmless no-op if it's already there
--    from an earlier migration).
-- -----------------------------------------------------------------------
ALTER TABLE public.transactions ADD COLUMN IF NOT EXISTS balance_before NUMERIC(12,2);

-- -----------------------------------------------------------------------
-- 2. withdrawals.status: widen the CHECK constraint to also allow
--    'completed' (the new terminal "money sent" state). Existing values
--    ('pending','approved','rejected','paid') are left untouched for any
--    historical rows — only new rows going forward will ever use
--    'completed'; 'approved' is no longer written by any function below.
-- -----------------------------------------------------------------------
ALTER TABLE public.withdrawals DROP CONSTRAINT IF EXISTS withdrawals_status_check;
ALTER TABLE public.withdrawals ADD CONSTRAINT withdrawals_status_check
  CHECK (status IN ('pending','approved','rejected','paid','completed'));

-- -----------------------------------------------------------------------
-- 3. request_withdrawal(): validates, locks the wallet row, deducts the
--    amount IMMEDIATELY, inserts one DEBIT transaction, creates the
--    'pending' withdrawal request, and notifies every admin — all in
--    one atomic function call.
-- -----------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.request_withdrawal(amount NUMERIC, p_bank_account_id UUID)
RETURNS public.withdrawals
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  current_balance NUMERIC;
  new_balance NUMERIC;
  v_withdrawal_id UUID := gen_random_uuid();
  v_requester_name TEXT;
  txn public.transactions;
  wd public.withdrawals;
BEGIN
  IF amount IS NULL OR amount <= 0 THEN
    RAISE EXCEPTION 'Withdrawal amount must be positive.';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.bank_accounts WHERE id = p_bank_account_id AND user_id = auth.uid()) THEN
    RAISE EXCEPTION 'Bank account not found for this user.';
  END IF;

  -- Lock the wallet row before reading it, so two simultaneous
  -- withdrawal requests from the same user can never both succeed
  -- against a balance that only supports one of them.
  SELECT balance INTO current_balance FROM public.wallets WHERE user_id = auth.uid() FOR UPDATE;
  IF current_balance IS NULL THEN
    RAISE EXCEPTION 'No wallet found.';
  END IF;
  IF current_balance < amount THEN
    RAISE EXCEPTION 'Insufficient balance.';
  END IF;

  new_balance := current_balance - amount;

  -- Deduct immediately.
  UPDATE public.wallets SET balance = new_balance, updated_at = NOW() WHERE user_id = auth.uid();

  -- Exactly one DEBIT transaction, with before/after balances.
  INSERT INTO public.transactions (
    user_id, type, amount, balance_before, balance_after,
    reference_type, reference_id, status, description
  )
  VALUES (
    auth.uid(), 'debit', amount, current_balance, new_balance,
    'withdrawal', v_withdrawal_id::text, 'completed', 'Withdrawal requested'
  )
  RETURNING * INTO txn;

  INSERT INTO public.withdrawals (id, user_id, bank_account_id, amount, status, transaction_id)
  VALUES (v_withdrawal_id, auth.uid(), p_bank_account_id, amount, 'pending', txn.id)
  RETURNING * INTO wd;

  -- Notify every admin. notifications is not touched by table
  -- structure changes here — this only inserts rows into it using the
  -- same columns the rest of the app already writes
  -- (user_id, title, message, type, reference_id, is_read).
  SELECT full_name INTO v_requester_name FROM public.profiles WHERE id = auth.uid();

  INSERT INTO public.notifications (user_id, title, message, type, reference_id, is_read)
  SELECT
    admin_profile.id,
    'Withdrawal Requested',
    COALESCE(v_requester_name, 'A user') || ' requested a withdrawal of Rs.' || amount::text || '.',
    'withdrawal_requested',
    v_withdrawal_id::text,
    false
  FROM public.profiles admin_profile
  WHERE admin_profile.role = 'admin';

  RETURN wd;
END;
$$;

-- -----------------------------------------------------------------------
-- 4. admin_review_withdrawal(): the admin can ONLY do two things now,
--    and neither of them is a general-purpose balance edit:
--
--    'completed' — confirms payout was sent. Only status + paid_at
--                   change. wallets.balance and transactions are
--                   NEVER touched here (the deduction already
--                   happened in request_withdrawal()).
--
--    'rejected'  — only allowed while status is still 'pending' (i.e.
--                   before the money has been marked as sent). Refunds
--                   the wallet: locks the wallet row, credits the
--                   amount back, inserts exactly ONE CREDIT
--                   transaction with balance_before/after, and marks
--                   the withdrawal 'rejected'.
--
--    Row-locking the withdrawal first, then re-checking status,
--    guarantees a withdrawal can never be completed or rejected twice,
--    and that a refund transaction is never inserted twice.
-- -----------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_review_withdrawal(
  p_withdrawal_id UUID,
  p_new_status TEXT,     -- 'completed' | 'rejected'
  p_note TEXT DEFAULT NULL
)
RETURNS public.withdrawals
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  wd public.withdrawals;
  current_balance NUMERIC;
  new_balance NUMERIC;
  txn public.transactions;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only an admin can review withdrawals.';
  END IF;

  IF p_new_status NOT IN ('completed', 'rejected') THEN
    RAISE EXCEPTION 'Invalid status. Admins may only mark a withdrawal completed or rejected.';
  END IF;

  -- Lock the withdrawal row so a second concurrent click can never
  -- process the same request twice.
  SELECT * INTO wd FROM public.withdrawals WHERE id = p_withdrawal_id FOR UPDATE;
  IF wd.id IS NULL THEN
    RAISE EXCEPTION 'Withdrawal not found.';
  END IF;

  IF wd.status <> 'pending' THEN
    RAISE EXCEPTION 'This withdrawal has already been reviewed (current status: %). Money can only be moved once.', wd.status;
  END IF;

  IF p_new_status = 'completed' THEN
    -- The admin is ONLY confirming the payout was sent. The deduction
    -- already happened when the request was submitted — do not touch
    -- wallets.balance and do not insert another transaction.
    UPDATE public.withdrawals
    SET status = 'completed',
        admin_note = COALESCE(p_note, admin_note),
        reviewed_at = NOW(),
        reviewed_by = auth.uid(),
        paid_at = NOW()
    WHERE id = p_withdrawal_id
    RETURNING * INTO wd;

  ELSIF p_new_status = 'rejected' THEN
    -- Reversal process: refund the wallet with a matching CREDIT
    -- transaction, since the amount was already deducted at request time.
    SELECT balance INTO current_balance FROM public.wallets WHERE user_id = wd.user_id FOR UPDATE;
    IF current_balance IS NULL THEN
      RAISE EXCEPTION 'No wallet found for this user.';
    END IF;

    new_balance := current_balance + wd.amount;

    UPDATE public.wallets SET balance = new_balance, updated_at = NOW() WHERE user_id = wd.user_id;

    INSERT INTO public.transactions (
      user_id, type, amount, balance_before, balance_after,
      reference_type, reference_id, status, description
    )
    VALUES (
      wd.user_id, 'credit', wd.amount, current_balance, new_balance,
      'withdrawal', wd.id::text, 'completed', 'Withdrawal rejected — refunded'
    )
    RETURNING * INTO txn;

    UPDATE public.withdrawals
    SET status = 'rejected',
        transaction_id = txn.id,
        admin_note = COALESCE(p_note, admin_note),
        reviewed_at = NOW(),
        reviewed_by = auth.uid()
    WHERE id = p_withdrawal_id
    RETURNING * INTO wd;

    INSERT INTO public.notifications (user_id, title, message, type, reference_id, is_read)
    VALUES (
      wd.user_id,
      'Withdrawal Rejected',
      'Your withdrawal request of Rs.' || wd.amount::text || ' was rejected and refunded to your wallet.',
      'withdrawal_rejected',
      wd.id::text,
      false
    );
  END IF;

  RETURN wd;
END;
$$;

COMMIT;
