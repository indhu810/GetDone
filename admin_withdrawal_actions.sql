-- =============================================================
-- Admin Withdrawal Review (approve / reject / mark paid)
-- Run in the Supabase SQL Editor AFTER route_history_bank_withdrawals.sql
-- =============================================================

BEGIN;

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
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only an admin can review withdrawals.';
  END IF;

  IF p_new_status NOT IN ('approved', 'rejected', 'paid') THEN
    RAISE EXCEPTION 'Invalid status.';
  END IF;

  SELECT * INTO wd FROM public.withdrawals WHERE id = p_withdrawal_id FOR UPDATE;
  IF wd.id IS NULL THEN
    RAISE EXCEPTION 'Withdrawal not found.';
  END IF;

  IF p_new_status = 'rejected' THEN
    IF wd.status NOT IN ('pending', 'approved') THEN
      RAISE EXCEPTION 'Only a pending or approved withdrawal can be rejected.';
    END IF;

    -- Refund the wallet
    SELECT balance INTO current_balance FROM public.wallets WHERE user_id = wd.user_id FOR UPDATE;
    new_balance := COALESCE(current_balance, 0) + wd.amount;
    UPDATE public.wallets SET balance = new_balance, updated_at = NOW() WHERE user_id = wd.user_id;

    INSERT INTO public.transactions (user_id, type, amount, balance_after, reference_type, reference_id, status, description)
    VALUES (wd.user_id, 'credit', wd.amount, new_balance, 'withdrawal', wd.id::text, 'completed', 'Withdrawal rejected — refunded');

    IF wd.transaction_id IS NOT NULL THEN
      UPDATE public.transactions SET status = 'failed' WHERE id = wd.transaction_id;
    END IF;

  ELSIF p_new_status = 'paid' THEN
    IF wd.status <> 'approved' THEN
      RAISE EXCEPTION 'Only an approved withdrawal can be marked as paid.';
    END IF;
    IF wd.transaction_id IS NOT NULL THEN
      UPDATE public.transactions SET status = 'completed' WHERE id = wd.transaction_id;
    END IF;

  ELSIF p_new_status = 'approved' THEN
    IF wd.status <> 'pending' THEN
      RAISE EXCEPTION 'Only a pending withdrawal can be approved.';
    END IF;
  END IF;

  UPDATE public.withdrawals
  SET status = p_new_status,
      admin_note = COALESCE(p_note, admin_note),
      reviewed_at = NOW(),
      reviewed_by = auth.uid(),
      paid_at = CASE WHEN p_new_status = 'paid' THEN NOW() ELSE paid_at END
  WHERE id = p_withdrawal_id
  RETURNING * INTO wd;

  RETURN wd;
END;
$$;

COMMIT;

-- =============================================================
-- Admin needs to read every user's withdrawals + linked bank account
-- (existing RLS on withdrawals already allows this via is_admin();
--  bank_accounts also already allows admin SELECT — nothing to add there.)
-- =============================================================
