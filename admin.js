import { supabase } from "../supabaseClient";

export async function getMyRole(userId) {
  if (!userId) return null;
  const { data, error } = await supabase.from("profiles").select("role, is_banned").eq("id", userId).maybeSingle();
  if (error) throw error;
  return data;
}

export async function getAdminStats() {
  const [{ count: totalUsers }, { count: activeJobs }, { count: completedJobs }, { count: pendingJobs }, payments] =
    await Promise.all([
      supabase.from("profiles").select("*", { count: "exact", head: true }),
      supabase.from("jobs").select("*", { count: "exact", head: true }).eq("status", "open"),
      supabase.from("applications").select("*", { count: "exact", head: true }).eq("tracking_status", "closed"),
      supabase.from("applications").select("*", { count: "exact", head: true }).in("tracking_status", ["accepted", "on_the_way", "arrived", "in_progress", "pending_confirmation"]),
      supabase.from("payments").select("amount").eq("status", "paid"),
    ]);

  const totalRevenue = (payments.data || []).reduce((s, p) => s + Number(p.amount || 0), 0);

  return { totalUsers: totalUsers || 0, activeJobs: activeJobs || 0, completedJobs: completedJobs || 0, pendingJobs: pendingJobs || 0, totalRevenue };
}

export async function getAllUsers({ limit = 100 } = {}) {
  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name, email, role, is_banned, rating, jobs_posted, created_at")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data || [];
}

export async function getAllJobs({ limit = 100 } = {}) {
  const { data, error } = await supabase
    .from("jobs")
    .select("id, title, status, location, salary, createdat, user_id")
    .order("createdat", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data || [];
}

export async function getAllPayments({ limit = 100 } = {}) {
  const { data, error } = await supabase
    .from("payments")
    .select("*, applications(jobs(title))")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data || [];
}

export async function setUserBanned(userId, isBanned) {
  const { error } = await supabase.from("profiles").update({ is_banned: isBanned }).eq("id", userId);
  if (error) throw error;
}

export async function adminDeleteJob(jobId) {
  const { error } = await supabase.from("jobs").delete().eq("id", jobId);
  if (error) throw error;
}

// -----------------------------
// Withdrawals
// -----------------------------

export async function getAllWithdrawals({ limit = 100 } = {}) {
  const { data, error } = await supabase
    .from("withdrawals")
    .select("*, bank_accounts(bank_name, account_number, account_holder_name), profiles:user_id(full_name, email)")
    .order("requested_at", { ascending: false })
    .limit(limit);
  if (error) throw error;
  return data || [];
}

export async function reviewWithdrawal(withdrawalId, newStatus, note) {
  const { data, error } = await supabase.rpc("admin_review_withdrawal", {
    p_withdrawal_id: withdrawalId,
    p_new_status: newStatus,
    p_note: note || null,
  });
  if (error) throw new Error(error.message || "Failed to update withdrawal.");
  return data;
}
