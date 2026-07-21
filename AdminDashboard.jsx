import React, { useEffect, useState } from "react";
import { toast } from "react-hot-toast";
import {
  getAdminStats,
  getAllUsers,
  getAllJobs,
  getAllPayments,
  setUserBanned,
  adminDeleteJob,
  getAllWithdrawals,
  reviewWithdrawal,
} from "../lib/admin";

const TABS = ["Overview", "Users", "Jobs", "Payments", "Withdrawals"];

export default function AdminDashboard() {
  const [tab, setTab] = useState("Overview");
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [jobs, setJobs] = useState([]);
  const [payments, setPayments] = useState([]);
  const [withdrawals, setWithdrawals] = useState([]);
  const [withdrawalBusyId, setWithdrawalBusyId] = useState(null);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [s, u, j, p, w] = await Promise.all([
        getAdminStats(),
        getAllUsers(),
        getAllJobs(),
        getAllPayments(),
        getAllWithdrawals(),
      ]);
      setStats(s);
      setUsers(u);
      setJobs(j);
      setPayments(p);
      setWithdrawals(w);
    } catch (err) {
      console.error("Admin load error:", err);
      toast.error("Failed to load admin data. Make sure your account has the admin role.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleBanToggle = async (u) => {
    try {
      await setUserBanned(u.id, !u.is_banned);
      setUsers((prev) => prev.map((x) => (x.id === u.id ? { ...x, is_banned: !u.is_banned } : x)));
      toast.success(u.is_banned ? "User unbanned." : "User banned.");
    } catch (err) {
      toast.error(err.message || "Action failed.");
    }
  };

  const handleDeleteJob = async (job) => {
    if (!window.confirm(`Delete "${job.title}"? This cannot be undone.`)) return;
    try {
      await adminDeleteJob(job.id);
      setJobs((prev) => prev.filter((j) => j.id !== job.id));
      toast.success("Job deleted.");
    } catch (err) {
      toast.error(err.message || "Delete failed.");
    }
  };

  const handleReviewWithdrawal = async (withdrawal, newStatus) => {
    if (newStatus === "rejected" && !window.confirm("Reject this withdrawal? The amount will be refunded to the user's wallet immediately.")) return;
    if (newStatus === "completed" && !window.confirm("Confirm the payout has actually been sent to the bank account? This cannot be undone.")) return;

    setWithdrawalBusyId(withdrawal.id);
    try {
      const note =
        newStatus === "rejected" ? window.prompt("Reason for rejection (optional):") || null : null;
      const updated = await reviewWithdrawal(withdrawal.id, newStatus, note);
      setWithdrawals((prev) => prev.map((w) => (w.id === withdrawal.id ? { ...w, ...updated } : w)));
      toast.success(newStatus === "completed" ? "Marked as completed." : "Withdrawal rejected and refunded.");
    } catch (err) {
      toast.error(err.message || "Action failed.");
    } finally {
      setWithdrawalBusyId(null);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-500 animate-pulse">
        Loading admin dashboard...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-6 md:px-8">
      <h1 className="text-2xl font-black text-slate-800 mb-1">Admin Dashboard</h1>
      <p className="text-sm text-slate-400 mb-6">Manage users, jobs, and payments across the platform.</p>

      <div className="flex gap-2 mb-6 border-b border-slate-200">
        {TABS.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-semibold border-b-2 transition ${
              tab === t ? "border-blue-600 text-blue-600" : "border-transparent text-slate-500 hover:text-slate-700"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === "Overview" && stats && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          {[
            ["Total Users", stats.totalUsers],
            ["Active Jobs", stats.activeJobs],
            ["Pending Bookings", stats.pendingJobs],
            ["Closed Bookings", stats.completedJobs],
            ["Total Revenue", `Rs.${stats.totalRevenue.toLocaleString()}`],
          ].map(([label, value]) => (
            <div key={label} className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
              <p className="text-xs text-slate-400 font-semibold uppercase mb-1">{label}</p>
              <p className="text-2xl font-black text-slate-800">{value}</p>
            </div>
          ))}
        </div>
      )}

      {tab === "Users" && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-500 text-xs uppercase font-semibold">
              <tr>
                <th className="text-left px-4 py-3">Name</th>
                <th className="text-left px-4 py-3">Email</th>
                <th className="text-left px-4 py-3">Role</th>
                <th className="text-left px-4 py-3">Rating</th>
                <th className="text-left px-4 py-3">Status</th>
                <th className="text-left px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3 font-semibold text-slate-700">{u.full_name || "—"}</td>
                  <td className="px-4 py-3 text-slate-500">{u.email}</td>
                  <td className="px-4 py-3 capitalize text-slate-500">{u.role}</td>
                  <td className="px-4 py-3 text-slate-500">{u.rating ? Number(u.rating).toFixed(1) : "—"}</td>
                  <td className="px-4 py-3">
                    {u.is_banned ? (
                      <span className="text-red-600 font-semibold text-xs">Banned</span>
                    ) : (
                      <span className="text-emerald-600 font-semibold text-xs">Active</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => handleBanToggle(u)}
                      className={`text-xs font-bold px-3 py-1.5 rounded-lg transition ${
                        u.is_banned ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100" : "bg-red-50 text-red-600 hover:bg-red-100"
                      }`}
                    >
                      {u.is_banned ? "Unban" : "Ban"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "Jobs" && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-500 text-xs uppercase font-semibold">
              <tr>
                <th className="text-left px-4 py-3">Title</th>
                <th className="text-left px-4 py-3">Location</th>
                <th className="text-left px-4 py-3">Salary</th>
                <th className="text-left px-4 py-3">Status</th>
                <th className="text-left px-4 py-3">Posted</th>
                <th className="text-left px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {jobs.map((j) => (
                <tr key={j.id}>
                  <td className="px-4 py-3 font-semibold text-slate-700">{j.title}</td>
                  <td className="px-4 py-3 text-slate-500">{j.location}</td>
                  <td className="px-4 py-3 text-slate-500">Rs.{j.salary}</td>
                  <td className="px-4 py-3 capitalize text-slate-500">{j.status}</td>
                  <td className="px-4 py-3 text-slate-500">{new Date(j.createdat).toLocaleDateString()}</td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => handleDeleteJob(j)}
                      className="text-xs font-bold px-3 py-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 transition"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "Payments" && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-500 text-xs uppercase font-semibold">
              <tr>
                <th className="text-left px-4 py-3">Invoice</th>
                <th className="text-left px-4 py-3">Job</th>
                <th className="text-left px-4 py-3">Amount</th>
                <th className="text-left px-4 py-3">Status</th>
                <th className="text-left px-4 py-3">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {payments.map((p) => (
                <tr key={p.id}>
                  <td className="px-4 py-3 font-mono text-xs text-slate-500">{p.invoice_number || "—"}</td>
                  <td className="px-4 py-3 font-semibold text-slate-700">{p.applications?.jobs?.title || "—"}</td>
                  <td className="px-4 py-3 text-slate-500">Rs.{Number(p.amount).toLocaleString()}</td>
                  <td className="px-4 py-3 capitalize text-slate-500">{p.status}</td>
                  <td className="px-4 py-3 text-slate-500">{new Date(p.created_at).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "Withdrawals" && (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-500 text-xs uppercase font-semibold">
              <tr>
                <th className="text-left px-4 py-3">User</th>
                <th className="text-left px-4 py-3">Amount</th>
                <th className="text-left px-4 py-3">Bank Account</th>
                <th className="text-left px-4 py-3">Requested</th>
                <th className="text-left px-4 py-3">Status</th>
                <th className="text-left px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {withdrawals.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    No withdrawal requests yet.
                  </td>
                </tr>
              ) : (
                withdrawals.map((w) => (
                  <tr key={w.id}>
                    <td className="px-4 py-3 font-semibold text-slate-700">
                      {w.profiles?.full_name || "—"}
                      <div className="text-xs text-slate-400 font-normal">{w.profiles?.email}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-500">Rs.{Number(w.amount).toLocaleString()}</td>
                    <td className="px-4 py-3 text-slate-500">
                      {w.bank_accounts?.bank_name || "—"}
                      {w.bank_accounts?.account_number && (
                        <div className="text-xs text-slate-400">••••{String(w.bank_accounts.account_number).slice(-4)}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-500">{new Date(w.requested_at).toLocaleDateString()}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`text-xs font-bold uppercase px-2.5 py-1 rounded-full ${
                          {
                            pending: "bg-amber-50 text-amber-600",
                            approved: "bg-blue-50 text-blue-600",
                            paid: "bg-emerald-50 text-emerald-600",
                            completed: "bg-emerald-50 text-emerald-600",
                            rejected: "bg-red-50 text-red-600",
                          }[w.status]
                        }`}
                      >
                        {w.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        {w.status === "pending" && (
                          <>
                            <button
                              disabled={withdrawalBusyId === w.id}
                              onClick={() => handleReviewWithdrawal(w, "completed")}
                              className="text-xs font-bold px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-600 hover:bg-emerald-100 transition disabled:opacity-50"
                            >
                              Mark Completed
                            </button>
                            <button
                              disabled={withdrawalBusyId === w.id}
                              onClick={() => handleReviewWithdrawal(w, "rejected")}
                              className="text-xs font-bold px-3 py-1.5 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 transition disabled:opacity-50"
                            >
                              Reject
                            </button>
                          </>
                        )}
                        {(w.status === "completed" || w.status === "paid" || w.status === "approved" || w.status === "rejected") && (
                          <span className="text-xs text-slate-300">—</span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
