import { supabase } from "../supabaseClient";

export async function getWallet(userId) {
  const { data, error } = await supabase.from("wallets").select("*").eq("user_id", userId).maybeSingle();
  if (error) throw error;
  return data || { user_id: userId, balance: 0 };
}

export async function getTransactions(userId, { limit = 50 } = {}) {
  const { data, error } = await supabase
    .from("transactions")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data || [];
}

/** Withdrawal request: atomically debits the wallet and creates a
 *  pending withdrawal (linked to a bank account) via the request_withdrawal() RPC. */
export async function requestWithdrawal(amount, bankAccountId) {
  if (!bankAccountId) throw new Error("Please add and select a bank account first.");
  const { data, error } = await supabase.rpc("request_withdrawal", {
    amount,
    p_bank_account_id: bankAccountId,
  });
  if (error) throw new Error(error.message || "Withdrawal failed.");
  return data;
}

export function subscribeToWallet(userId, onChange) {
  const channel = supabase
    .channel(`wallet-${userId}`)
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "wallets", filter: `user_id=eq.${userId}` },
      (payload) => onChange(payload.new)
    )
    .subscribe();
  return () => supabase.removeChannel(channel);
}

/** Fires whenever a new transaction row is written for this user (e.g. the
 *  debit inserted by admin_review_withdrawal() on approval). Used to
 *  auto-refresh the transaction history without a manual reload. */
export function subscribeToTransactions(userId, onInsert) {
  const channel = supabase
    .channel(`transactions-${userId}`)
    .on(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: "transactions", filter: `user_id=eq.${userId}` },
      (payload) => onInsert(payload.new)
    )
    .subscribe();
  return () => supabase.removeChannel(channel);
}

// -----------------------------
// Bank accounts
// -----------------------------

export async function getBankAccounts(userId) {
  const { data, error } = await supabase
    .from("bank_accounts")
    .select("*")
    .eq("user_id", userId)
    .order("is_primary", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data || [];
}

export async function addBankAccount(userId, account) {
  // If this is the user's first account, make it primary automatically.
  const existing = await getBankAccounts(userId);
  const { data, error } = await supabase
    .from("bank_accounts")
    .insert([{ user_id: userId, ...account, is_primary: existing.length === 0 }])
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function deleteBankAccount(accountId) {
  const { error } = await supabase.from("bank_accounts").delete().eq("id", accountId);
  if (error) throw error;
}

export async function setPrimaryBankAccount(userId, accountId) {
  await supabase.from("bank_accounts").update({ is_primary: false }).eq("user_id", userId);
  const { error } = await supabase.from("bank_accounts").update({ is_primary: true }).eq("id", accountId);
  if (error) throw error;
}

// -----------------------------
// Withdrawals (status tracking)
// -----------------------------

export async function getWithdrawals(userId) {
  const { data, error } = await supabase
    .from("withdrawals")
    .select("*, bank_accounts(bank_name, account_number)")
    .eq("user_id", userId)
    .order("requested_at", { ascending: false });
  if (error) throw error;
  return data || [];
}

export function subscribeToWithdrawals(userId, onChange) {
  const channel = supabase
    .channel(`withdrawals-${userId}`)
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: "withdrawals", filter: `user_id=eq.${userId}` },
      (payload) => onChange(payload.new)
    )
    .subscribe();
  return () => supabase.removeChannel(channel);
}
