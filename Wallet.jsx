import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/Usercontext";
import { toast } from "react-hot-toast";
import { supabase } from "../supabaseClient";
import {
  ArrowLeftIcon,
  ArrowUpCircleIcon,
  ArrowDownCircleIcon,
  ClockIcon,
  BanknotesIcon,
  BuildingLibraryIcon,
  CheckBadgeIcon,
  PlusIcon,
  TrashIcon,
} from "@heroicons/react/24/outline";
import Navbar from "./Navbar";
import Sidebar from "./Accountsidebar";
import {
  getWallet,
  getTransactions,
  requestWithdrawal,
  subscribeToWallet,
  subscribeToTransactions,
  subscribeToWithdrawals,
  getBankAccounts,
  addBankAccount,
  deleteBankAccount,
  setPrimaryBankAccount,
  getWithdrawals,
} from "../lib/wallet";
import { ListPageSkeleton } from "./Skeletons";

function BankAccountModal({ onSave, onClose, busy }) {
  const [form, setForm] = useState({
    account_holder_name: "",
    bank_name: "",
    account_number: "",
    ifsc_code: "",
    upi_id: "",
  });
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const canSave = form.account_holder_name.trim() && form.bank_name.trim() && form.account_number.trim();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm px-4">
      <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-sm border border-slate-100">
        <h3 className="text-base font-bold text-slate-800 mb-4">Add Bank Account</h3>
        <div className="space-y-3">
          <input className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-blue-500" placeholder="Account Holder Name" value={form.account_holder_name} onChange={set("account_holder_name")} />
          <input className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-blue-500" placeholder="Bank Name" value={form.bank_name} onChange={set("bank_name")} />
          <input className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-blue-500" placeholder="Account Number" value={form.account_number} onChange={set("account_number")} />
          <input className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-blue-500" placeholder="IFSC Code" value={form.ifsc_code} onChange={set("ifsc_code")} />
          <input className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm outline-none focus:border-blue-500" placeholder="UPI ID (optional)" value={form.upi_id} onChange={set("upi_id")} />
        </div>
        <div className="flex gap-3 mt-5">
          <button onClick={onClose} className="flex-1 border border-slate-200 text-slate-500 text-sm font-semibold py-2.5 rounded-xl hover:bg-slate-50 transition">Cancel</button>
          <button
            disabled={busy || !canSave}
            onClick={() => onSave(form)}
            className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold py-2.5 rounded-xl transition"
          >
            {busy ? "Saving..." : "Save"}
          </button>
        </div>
      </div>
    </div>
  );
}

const WITHDRAWAL_STATUS_STYLE = {
  pending: "text-amber-600 bg-amber-50",
  approved: "text-blue-600 bg-blue-50",
  paid: "text-emerald-600 bg-emerald-50",
  completed: "text-emerald-600 bg-emerald-50",
  rejected: "text-red-600 bg-red-50",
};

export default function Wallet() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [balance, setBalance] = useState(0);
  const [transactions, setTransactions] = useState([]);
  const [pending, setPending] = useState([]);
  const [withdrawAmt, setWithdrawAmt] = useState("");
  const [modal, setModal] = useState(null);
  const [busy, setBusy] = useState(false);
  const [activeTab, setActiveTab] = useState("all");
  const [bankAccounts, setBankAccounts] = useState([]);
  const [selectedBankId, setSelectedBankId] = useState(null);
  const [withdrawals, setWithdrawals] = useState([]);

  useEffect(() => {
    if (!user?.id) return;
    let unsubWallet = () => {};
    let unsubTxns = () => {};
    let unsubWithdrawals = () => {};

    const load = async () => {
      setLoading(true);
      try {
        const [wallet, txns, pendingRes, banks, wds] = await Promise.all([
          getWallet(user.id),
          getTransactions(user.id),
          supabase
            .from("applications")
            .select("id, final_cost, bid_amount, jobs(title, salary, user_id)")
            .eq("user_id", user.id)
            .eq("tracking_status", "completed"),
          getBankAccounts(user.id),
          getWithdrawals(user.id),
        ]);
        setBalance(wallet.balance || 0);
        setTransactions(txns);
        setBankAccounts(banks);
        setSelectedBankId(banks.find((b) => b.is_primary)?.id || banks[0]?.id || null);
        setWithdrawals(wds);
        setPending(
          (pendingRes.data || []).map((p) => ({
            id: p.id,
            job: p.jobs?.title || "Job",
            amount: p.final_cost || p.bid_amount || p.jobs?.salary || 0,
          }))
        );
      } catch (err) {
        console.error("Wallet load error:", err);
        toast.error("Couldn't load wallet.");
      } finally {
        setLoading(false);
      }
    };

    load();

    // Available Balance always comes straight from wallets.balance —
    // this fires the moment an admin approves a withdrawal.
    unsubWallet = subscribeToWallet(user.id, (w) => setBalance(w.balance || 0));

    // The ledger (balance_before/balance_after per row) is never
    // recalculated on the frontend — re-fetch it from the DB whenever a
    // new transaction is inserted (e.g. the debit row an approval creates).
    unsubTxns = subscribeToTransactions(user.id, async () => {
      try {
        setTransactions(await getTransactions(user.id));
      } catch (err) {
        console.error("Transaction refresh error:", err);
      }
    });

    // Withdrawal status (pending/approved/rejected/paid) refreshes live too.
    unsubWithdrawals = subscribeToWithdrawals(user.id, async () => {
      try {
        setWithdrawals(await getWithdrawals(user.id));
      } catch (err) {
        console.error("Withdrawals refresh error:", err);
      }
    });

    return () => {
      unsubWallet();
      unsubTxns();
      unsubWithdrawals();
    };
  }, [user]);

  const totalEarned = transactions.filter((t) => t.type === "credit").reduce((s, t) => s + Number(t.amount), 0);
  const totalWithdrawn = transactions
    .filter((t) => t.type === "debit" && t.reference_type === "withdrawal" && t.status !== "failed")
    .reduce((s, t) => s + Number(t.amount), 0);
  const pendingTotal = pending.reduce((s, p) => s + Number(p.amount), 0);

  const filtered =
    activeTab === "all"
      ? transactions
      : activeTab === "received"
      ? transactions.filter((t) => t.type === "credit")
      : transactions.filter((t) => t.type === "debit");

  const handleWithdraw = async () => {
    const amt = parseFloat(withdrawAmt);
    if (!amt || amt <= 0) return toast.error("Enter a valid amount");
    if (amt > balance) return toast.error("Insufficient balance");
    if (!selectedBankId) return toast.error("Add a bank account first");
    setBusy(true);
    try {
      await requestWithdrawal(amt, selectedBankId);
      toast.success(`Rs.${amt.toLocaleString()} deducted. Withdrawal is pending payout.`);
      const [wallet, txns, wds] = await Promise.all([getWallet(user.id), getTransactions(user.id), getWithdrawals(user.id)]);
      setBalance(wallet.balance || 0);
      setTransactions(txns);
      setWithdrawals(wds);
      setModal(null);
      setWithdrawAmt("");
    } catch (err) {
      toast.error(err.message || "Withdrawal failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleSaveBankAccount = async (form) => {
    setBusy(true);
    try {
      const created = await addBankAccount(user.id, form);
      const banks = await getBankAccounts(user.id);
      setBankAccounts(banks);
      setSelectedBankId(created.id);
      toast.success("Bank account added.");
      setModal(null);
    } catch (err) {
      toast.error(err.message || "Couldn't save bank account.");
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteBankAccount = async (accountId) => {
    if (!window.confirm("Remove this bank account?")) return;
    try {
      await deleteBankAccount(accountId);
      const banks = await getBankAccounts(user.id);
      setBankAccounts(banks);
      if (selectedBankId === accountId) setSelectedBankId(banks[0]?.id || null);
      toast.success("Bank account removed.");
    } catch (err) {
      toast.error(err.message || "Couldn't remove bank account.");
    }
  };

  const handleSetPrimary = async (accountId) => {
    try {
      await setPrimaryBankAccount(user.id, accountId);
      const banks = await getBankAccounts(user.id);
      setBankAccounts(banks);
      toast.success("Primary account updated.");
    } catch (err) {
      toast.error(err.message || "Couldn't update primary account.");
    }
  };

  const maskAccountNumber = (num) => (num ? `••••${String(num).slice(-4)}` : "");

  if (loading) return <ListPageSkeleton rows={6} />;

  return (
    <div className="flex flex-col min-h-screen bg-white">
      <Navbar />

      <div className="flex flex-1 max-w-7xl mx-auto w-full px-4 gap-6 pt-6 pb-10">
        <aside className="hidden md:block w-72 flex-shrink-0">
          <Sidebar />
        </aside>

        <main className="flex-1 min-w-0 space-y-6">
          <button onClick={() => navigate(-1)} className="flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-blue-600 transition">
            <ArrowLeftIcon className="w-3.5 h-3.5" /><span>Back</span>
          </button>

          <div className="rounded-2xl overflow-hidden bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-800 p-6 md:p-8 text-white relative shadow-lg">
            <div className="absolute -top-10 -right-10 w-48 h-48 bg-white/10 rounded-full pointer-events-none" />
            <div className="absolute bottom-0 right-32 w-28 h-28 bg-indigo-500/20 rounded-full pointer-events-none" />

            <div className="flex items-start justify-between mb-6 relative">
              <div>
                <p className="text-blue-200 text-xs font-semibold uppercase tracking-widest mb-2">Available Balance</p>
                <p className="text-5xl font-extrabold tracking-tight">
                  <span className="text-blue-300 text-2xl font-semibold mr-1">Rs.</span>
                  {balance.toLocaleString()}
                </p>
              </div>
              <div className="bg-white/15 rounded-2xl p-3 backdrop-blur-sm">
                <BanknotesIcon className="w-7 h-7 text-white" />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4 border-t border-white/15 pt-5 relative mb-6">
              <div>
                <p className="text-blue-300 text-xs mb-1">Total Earned</p>
                <p className="text-white font-bold text-lg">Rs.{totalEarned.toLocaleString()}</p>
              </div>
              <div>
                <p className="text-blue-300 text-xs mb-1">Withdrawn</p>
                <p className="text-white font-bold text-lg">Rs.{totalWithdrawn.toLocaleString()}</p>
              </div>
              <div>
                <p className="text-blue-300 text-xs mb-1">Pending</p>
                <p className="text-amber-300 font-bold text-lg">Rs.{pendingTotal.toLocaleString()}</p>
              </div>
            </div>

            <div className="flex gap-3 relative">
              <button
                onClick={() => setModal(bankAccounts.length === 0 ? "add-bank" : "withdraw")}
                className="flex-1 flex items-center justify-center gap-2 bg-white text-blue-600 hover:bg-blue-50 text-sm font-bold py-3 rounded-xl transition shadow-sm"
              >
                <ArrowUpCircleIcon className="w-4 h-4" />Withdraw
              </button>
            </div>
          </div>

          {pending.length > 0 && (
            <div>
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wide mb-3">Awaiting Payment</p>
              <div className="flex gap-3 overflow-x-auto pb-1 no-scrollbar">
                {pending.map((p) => (
                  <div key={p.id} className="flex-shrink-0 bg-amber-50 border border-amber-100 rounded-xl px-4 py-3 min-w-[200px]">
                    <p className="text-sm font-semibold text-slate-800 mb-0.5">{p.job}</p>
                    <p className="text-xs text-slate-400 mb-2">Waiting for client to pay</p>
                    <p className="text-amber-600 font-bold">Rs.{Number(p.amount).toLocaleString()}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div>
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wide">Bank Accounts</p>
              <button
                onClick={() => setModal("add-bank")}
                className="flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
              >
                <PlusIcon className="w-3.5 h-3.5" /> Add
              </button>
            </div>
            {bankAccounts.length === 0 ? (
              <p className="text-xs text-slate-400 italic">No bank account linked yet — add one to withdraw funds.</p>
            ) : (
              <div className="space-y-2">
                {bankAccounts.map((b) => (
                  <div
                    key={b.id}
                    className={`flex items-center gap-3 border rounded-xl px-3 py-2.5 ${
                      selectedBankId === b.id ? "border-blue-300 bg-blue-50/40" : "border-slate-200"
                    }`}
                  >
                    <BuildingLibraryIcon className="w-5 h-5 text-slate-400 flex-shrink-0" />
                    <button className="flex-1 min-w-0 text-left" onClick={() => setSelectedBankId(b.id)}>
                      <p className="text-sm font-semibold text-slate-800 truncate">{b.bank_name}</p>
                      <p className="text-xs text-slate-400">{b.account_holder_name} · {maskAccountNumber(b.account_number)}</p>
                    </button>
                    {b.is_primary ? (
                      <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-600">
                        <CheckBadgeIcon className="w-3.5 h-3.5" /> Primary
                      </span>
                    ) : (
                      <button onClick={() => handleSetPrimary(b.id)} className="text-[10px] font-semibold text-slate-400 hover:text-blue-600">
                        Set Primary
                      </button>
                    )}
                    <button onClick={() => handleDeleteBankAccount(b.id)} className="text-slate-300 hover:text-red-500">
                      <TrashIcon className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {withdrawals.length > 0 && (
            <div>
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wide mb-3">Withdrawal Requests</p>
              <div className="divide-y divide-slate-100">
                {withdrawals.map((w) => (
                  <div key={w.id} className="flex items-center justify-between py-3">
                    <div>
                      <p className="text-sm font-semibold text-slate-800">Rs.{Number(w.amount).toLocaleString()}</p>
                      <p className="text-xs text-slate-400">
                        {w.bank_accounts?.bank_name} · {maskAccountNumber(w.bank_accounts?.account_number)} ·{" "}
                        {new Date(w.requested_at).toLocaleDateString()}
                      </p>
                    </div>
                    <span className={`text-[10px] font-bold uppercase px-2.5 py-1 rounded-full ${WITHDRAWAL_STATUS_STYLE[w.status]}`}>
                      {w.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div>
            <div className="flex items-center justify-between mb-4">
              <p className="text-sm font-bold text-slate-800">Transactions</p>
              <div className="flex bg-slate-100 rounded-xl p-1 gap-1">
                {["all", "received", "debit"].map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className={`text-xs font-semibold px-3 py-1.5 rounded-lg capitalize transition ${activeTab === tab ? "bg-white text-blue-600 shadow-sm" : "text-slate-500 hover:text-slate-700"}`}
                  >
                    {tab === "debit" ? "Sent" : tab.charAt(0).toUpperCase() + tab.slice(1)}
                  </button>
                ))}
              </div>
            </div>

            <div className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <p className="text-slate-400 text-sm text-center py-10">No transactions found.</p>
              ) : (
                filtered.map((tx) => (
                  <div key={tx.id} className="flex items-center gap-3 py-3.5 hover:bg-slate-50/50 px-1 rounded-xl transition-colors">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${tx.type === "credit" ? "bg-emerald-50" : "bg-rose-50"}`}>
                      {tx.type === "credit" ? (
                        <ArrowDownCircleIcon className="w-5 h-5 text-emerald-500" />
                      ) : (
                        <ArrowUpCircleIcon className="w-5 h-5 text-rose-400" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-slate-800">{tx.description || (tx.type === "credit" ? "Payment received" : "Withdrawal")}</p>
                      <p className="text-xs text-slate-400">{new Date(tx.created_at).toLocaleDateString()}</p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className={`text-sm font-bold ${tx.type === "credit" ? "text-emerald-600" : "text-rose-500"}`}>
                        {tx.type === "credit" ? "+" : "-"}Rs.{Number(tx.amount).toLocaleString()}
                      </p>
                      <p className={`text-xs font-medium flex items-center justify-end gap-1 ${tx.status === "completed" ? "text-emerald-500" : "text-amber-400"}`}>
                        {tx.status === "pending" && <ClockIcon className="w-3 h-3" />}
                        {tx.status === "completed" ? "Completed" : tx.status === "pending" ? "Pending" : "Failed"}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </main>
      </div>

      {modal === "withdraw" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm px-4">
          <div className="bg-white rounded-2xl shadow-2xl p-6 w-full max-w-sm border border-slate-100">
            <h3 className="text-base font-bold text-slate-800 mb-0.5">Withdraw Money</h3>
            <p className="text-xs text-slate-400 mb-4">Available: Rs.{balance.toLocaleString()}</p>

            <label className="text-xs font-semibold text-slate-500 mb-1.5 block">To account</label>
            <select
              value={selectedBankId || ""}
              onChange={(e) => setSelectedBankId(e.target.value)}
              className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm mb-4 outline-none focus:border-blue-500"
            >
              {bankAccounts.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.bank_name} · {maskAccountNumber(b.account_number)}
                </option>
              ))}
            </select>

            <input
              type="number"
              min="1"
              value={withdrawAmt}
              onChange={(e) => setWithdrawAmt(e.target.value)}
              placeholder="0.00"
              className="w-full text-3xl font-bold text-slate-800 text-center border-b-2 border-slate-200 focus:border-blue-500 outline-none pb-2 mb-6 bg-transparent"
            />
            <div className="flex gap-3">
              <button
                onClick={() => {
                  setModal(null);
                  setWithdrawAmt("");
                }}
                className="flex-1 border border-slate-200 text-slate-500 text-sm font-semibold py-2.5 rounded-xl hover:bg-slate-50 transition"
              >
                Cancel
              </button>
              <button
                disabled={busy}
                onClick={handleWithdraw}
                className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold py-2.5 rounded-xl transition"
              >
                {busy ? "..." : "Withdraw"}
              </button>
            </div>
          </div>
        </div>
      )}

      {modal === "add-bank" && (
        <BankAccountModal onSave={handleSaveBankAccount} onClose={() => setModal(null)} busy={busy} />
      )}
    </div>
  );
}
