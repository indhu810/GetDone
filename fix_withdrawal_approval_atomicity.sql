-- =============================================================
-- FIX: Withdrawal balance must only change on ADMIN APPROVAL,
--      never on request, and every wallet write must be atomic
--      (row-locked) — never a plain JS read-then-write.
--
-- Run in the Supabase SQL Editor AFTER route_history_bank_withdrawals.sql
-- and admin_withdrawal_actions.sql.
--
-- This file only ALTERs/REPLACEs existing objects. No tables are dropped
-- or recreated.
-- =============================================================

BEGIN;

-- -----------------------------------------------------------------------
-- 1. transactions needs balance_before as well as balance_after so the
--    ledger is self-explanatory (Debit ₹200, Before ₹1000, After ₹800).
-- -----------------------------------------------------------------------
ALTER TABLE public.transactions ADD COLUMN IF NOT EXISTS balance_before NUMERIC(12,2);

-- -----------------------------------------------------------------------
-- 2. request_withdrawal(): NO LONGER touches wallets.balance.
--    It only validates and creates a 'pending' withdrawals row.
--    "Available to withdraw" = wallet balance minus amounts already
--    held by the user's other pending requests (prevents someone
--    submitting 3 withdrawals that together exceed their balance;
--    the real, final check still happens atomically on approval).
-- -----------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.request_withdrawal(amount NUMERIC, p_bank_account_id UUID)
RETURNS public.withdrawals
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  current_balance NUMERIC;
  held_amount NUMERIC;
  wd public.withdrawals;
BEGIN
  IF amount IS NULL OR amount <= 0 THEN
    RAISE EXCEPTION 'Withdrawal amount must be positive.';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.bank_accounts WHERE id = p_bank_account_id AND user_id = auth.uid()) THEN
    RAISE EXCEPTION 'Bank account not found for this user.';
  END IF;

  SELECT balance INTO current_balance FROM public.wallets WHERE user_id = auth.uid();
  IF current_balance IS NULL THEN
    RAISE EXCEPTION 'No wallet found.';
  END IF;

  SELECT COALESCE(SUM(amount), 0) INTO held_amount
  FROM public.withdrawals
  WHERE user_id = auth.uid() AND status = 'pending';

  IF (current_balance - held_amount) < amount THEN
    RAISE EXCEPTION 'Insufficient available balance (some funds may already be held by another pending withdrawal request).';
  END IF;

  -- IMPORTANT: wallets.balance is intentionally NOT modified here.
  -- It only changes inside admin_review_withdrawal() when status -> 'approved'.
  INSERT INTO public.withdrawals (user_id, bank_account_id, amount, status)
  VALUES (auth.uid(), p_bank_account_id, amount, 'pending')
  RETURNING * INTO wd;

  RETURN wd;
END;
$$;

-- -----------------------------------------------------------------------
-- 3. admin_review_withdrawal(): this is now the ONLY place a withdrawal
--    can ever change wallets.balance, and it does so atomically:
--      - locks the withdrawal row first, then the wallet row
--        (fixed lock order everywhere => no deadlocks)
--      - re-checks status inside the lock (blocks double-approval and
--        double transaction inserts, even under concurrent requests)
--      - re-reads the balance from the DB after acquiring the lock
--        (blocks concurrent over-withdrawal: A and B for the same
--        wallet can never both succeed)
--      - inserts exactly one DEBIT transaction, with balance_before/after
--      - rejecting NEVER touches the balance (money was never moved)
--      - the whole function body is one implicit Postgres transaction:
--        any RAISE EXCEPTION rolls back every write it made
-- -----------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_review_withdrawal(
  p_withdrawal_id UUID,
  p_new_status TEXT,     -- 'approved' | 'rejected' | 'paid'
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

  IF p_new_status NOT IN ('approved', 'rejected', 'paid') THEN
    RAISE EXCEPTION 'Invalid status.';
  END IF;

  -- Lock the withdrawal row first (fixed order: withdrawal -> wallet).
  SELECT * INTO wd FROM public.withdrawals WHERE id = p_withdrawal_id FOR UPDATE;
  IF wd.id IS NULL THEN
    RAISE EXCEPTION 'Withdrawal not found.';
  END IF;

  IF p_new_status = 'approved' THEN
    -- Double-approval protection: this check happens while the row is
    -- locked, so a concurrent second "approve" call for the SAME
    -- withdrawal blocks here until the first commits, then fails.
    IF wd.status <> 'pending' THEN
      RAISE EXCEPTION 'Only a pending withdrawal can be approved (current status: %).', wd.status;
    END IF;

    -- Lock the wallet row. This is what serializes two DIFFERENT
    -- withdrawals (A, B) against the same wallet: the second approval
    -- waits here until the first transaction commits or rolls back,
    -- then re-reads the now-updated balance below.
    SELECT balance INTO current_balance FROM public.wallets WHERE user_id = wd.user_id FOR UPDATE;
    IF current_balance IS NULL THEN
      RAISE EXCEPTION 'No wallet found for this user.';
    END IF;
    IF current_balance < wd.amount THEN
      RAISE EXCEPTION 'Insufficient wallet balance for this withdrawal.';
    END IF;

    new_balance := current_balance - wd.amount;

    UPDATE public.wallets SET balance = new_balance, updated_at = NOW() WHERE user_id = wd.user_id;

    INSERT INTO public.transactions (
      user_id, type, amount, balance_before, balance_after,
      reference_type, reference_id, status, description
    )
    VALUES (
      wd.user_id, 'debit', wd.amount, current_balance, new_balance,
      'withdrawal', wd.id::text, 'completed', 'Withdrawal approved'
    )
    RETURNING * INTO txn;

    UPDATE public.withdrawals
    SET status = 'approved',
        transaction_id = txn.id,
        admin_note = COALESCE(p_note, admin_note),
        reviewed_at = NOW(),
        reviewed_by = auth.uid()
    WHERE id = p_withdrawal_id
    RETURNING * INTO wd;

  ELSIF p_new_status = 'rejected' THEN
    -- A withdrawal can only be rejected while still 'pending' — at that
    -- point no money has ever left the wallet, so rejection NEVER
    -- changes wallets.balance and NEVER inserts a transaction.
    IF wd.status <> 'pending' THEN
      RAISE EXCEPTION 'Only a pending withdrawal can be rejected (current status: %). An approved withdrawal has already been paid out and cannot be reversed here.', wd.status;
    END IF;

    UPDATE public.withdrawals
    SET status = 'rejected',
        admin_note = COALESCE(p_note, admin_note),
        reviewed_at = NOW(),
        reviewed_by = auth.uid()
    WHERE id = p_withdrawal_id
    RETURNING * INTO wd;

  ELSIF p_new_status = 'paid' THEN
    -- 'paid' just confirms the bank transfer went out; the balance was
    -- already debited at approval time, so no balance change here.
    IF wd.status <> 'approved' THEN
      RAISE EXCEPTION 'Only an approved withdrawal can be marked as paid (current status: %).', wd.status;
    END IF;

    IF wd.transaction_id IS NOT NULL THEN
      UPDATE public.transactions SET status = 'completed' WHERE id = wd.transaction_id;
    END IF;

    UPDATE public.withdrawals
    SET status = 'paid',
        admin_note = COALESCE(p_note, admin_note),
        paid_at = NOW()
    WHERE id = p_withdrawal_id
    RETURNING * INTO wd;
  END IF;

  RETURN wd;
END;
$$;

-- -----------------------------------------------------------------------
-- 4. credit_wallet(): atomic, row-locked replacement for the unsafe
--    "select balance -> compute in JS -> upsert" pattern that was in
--    verify-razorpay-payment. Locked down to service_role only, since
--    it takes an arbitrary user id and must never be callable by a
--    regular logged-in user (that would let anyone credit themselves).
-- -----------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.credit_wallet(
  p_user_id UUID,
  p_amount NUMERIC,
  p_reference_type TEXT,
  p_reference_id TEXT,
  p_description TEXT DEFAULT NULL
)
RETURNS public.transactions
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  current_balance NUMERIC;
  new_balance NUMERIC;
  txn public.transactions;
BEGIN
  IF p_amount IS NULL OR p_amount <= 0 THEN
    RAISE EXCEPTION 'Credit amount must be positive.';
  END IF;

  INSERT INTO public.wallets (user_id, balance)
  VALUES (p_user_id, 0)
  ON CONFLICT (user_id) DO NOTHING;

  SELECT balance INTO current_balance FROM public.wallets WHERE user_id = p_user_id FOR UPDATE;

  new_balance := current_balance + p_amount;

  UPDATE public.wallets SET balance = new_balance, updated_at = NOW() WHERE user_id = p_user_id;

  INSERT INTO public.transactions (
    user_id, type, amount, balance_before, balance_after,
    reference_type, reference_id, status, description
  )
  VALUES (
    p_user_id, 'credit', p_amount, current_balance, new_balance,
    p_reference_type, p_reference_id, 'completed', p_description
  )
  RETURNING * INTO txn;

  RETURN txn;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.credit_wallet(UUID, NUMERIC, TEXT, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.credit_wallet(UUID, NUMERIC, TEXT, TEXT, TEXT) TO service_role;

COMMIT;

-- =============================================================
-- One-time backfill (optional, safe to run): for existing rows inserted
-- before this migration, balance_before is unknown, so it's left NULL.
-- No data is changed for old rows — this file never touches existing
-- wallets.balance or historical transactions rows.
-- =============================================================
