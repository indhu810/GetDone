import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../supabaseClient";
import { useAuth } from "../context/Usercontext";
import { getJobs } from "../server/Jobserver";
import {
  MagnifyingGlassIcon,
  MapPinIcon,
  BriefcaseIcon,
  SparklesIcon,
} from "@heroicons/react/24/solid";
import { BellIcon, BanknotesIcon, CheckBadgeIcon } from "@heroicons/react/24/outline";
import Navbar from "./Navbar";
import Sidebar from "./Accountsidebar";
import { toast } from "react-hot-toast";

export default function ExploreHub() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [profile, setProfile] = useState(null);
  const [latestJobs, setLatestJobs] = useState([]);
  const [allJobs, setAllJobs] = useState([]);
  const [loadingGigs, setLoadingGigs] = useState(true);

  // Fetch current user profile
  useEffect(() => {
    if (!user?.id) return;
    async function fetchUserProfile() {
      const { data } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .maybeSingle();
      setProfile(data);
    }
    fetchUserProfile();
  }, [user]);

  // Fetch jobs
  useEffect(() => {
    async function fetchJobs() {
      try {
        setLoadingGigs(true);
        const data = await getJobs();
        const sorted = (data || []).sort(
          (a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0)
        );
        setLatestJobs(sorted.slice(0, 3));
        setAllJobs(sorted);
      } catch (err) {
        console.error("Error fetching jobs:", err);
      } finally {
        setLoadingGigs(false);
      }
    }
    fetchJobs();
  }, []);

  const displayName = profile?.full_name || user?.user_metadata?.name || "User";
  const userProfession = profile?.profession || null;
  const userLocation = profile?.address || null;

  // Trending: filter by profession/location, fallback to latest 4
  const trendingJobs = allJobs
    .filter((job) => {
      if (!userProfession && !userLocation) return true;
      const profMatch =
        userProfession &&
        (job.title?.toLowerCase().includes(userProfession.toLowerCase()) ||
          job.description?.toLowerCase().includes(userProfession.toLowerCase()));
      const locMatch =
        userLocation &&
        job.location?.toLowerCase().includes(userLocation.toLowerCase());
      return profMatch || locMatch;
    })
    .slice(0, 4);

  const displayTrending = trendingJobs.length > 0 ? trendingJobs : allJobs.slice(0, 4);

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-slate-50">
      {/* Navbar — desktop only (Navbar has hidden md:block logic built-in) */}
      <Navbar />

      <div className="flex-grow overflow-hidden flex flex-col min-h-0">

        {/* ═══════════════ MOBILE VIEW ═══════════════ */}
        <div className="md:hidden flex-grow overflow-y-auto bg-slate-100 pb-24">
          <div className="w-full max-w-lg mx-auto bg-white min-h-screen border-x border-slate-200/80 flex flex-col">

            {/* Mobile Header */}
            <div className="flex justify-between items-start pt-6 px-5 pb-4 bg-white">
              <div>
                <h1 className="text-2xl font-black text-slate-900 leading-tight">
                  Hello, {displayName} 👋
                </h1>
                <p className="text-xs text-slate-400 font-semibold mt-0.5">Great to see you!</p>
              </div>
              <button
                onClick={() => navigate("/account/notification")}
                className="p-1 text-slate-700 relative active:opacity-70 cursor-pointer"
              >
                <BellIcon className="w-6 h-6" />
              </button>
            </div>

            {/* Mobile Wallet Card */}
            <div className="px-5 mt-2">
              <div className="bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-800 rounded-3xl p-5 text-white shadow-sm relative overflow-hidden">
                <div className="absolute -top-12 -right-12 w-32 h-32 rounded-full bg-white/5 pointer-events-none" />
                <div className="flex justify-between items-start relative z-10">
                  <div>
                    <p className="text-white/70 text-xs font-semibold uppercase tracking-wider">Wallet Balance</p>
                    <p className="text-3xl font-black mt-1">₹3,450</p>
                  </div>
                  <button
                    onClick={() => toast.success("Withdrawal initiated! Processing in 2-3 business days.")}
                    className="bg-white text-blue-700 hover:bg-slate-100 font-extrabold text-xs px-4 py-2.5 rounded-xl shadow-xs active:scale-95 transition-all cursor-pointer"
                  >
                    Withdraw
                  </button>
                </div>
                <div className="border-t border-white/15 my-4" />
                <div className="grid grid-cols-2 gap-4 relative z-10">
                  <div>
                    <p className="text-white/60 text-[10px] font-bold uppercase tracking-wider">Total Earnings</p>
                    <p className="text-lg font-black mt-0.5">₹18,650</p>
                  </div>
                  <div className="border-l border-white/15 pl-4">
                    <p className="text-white/60 text-[10px] font-bold uppercase tracking-wider">Jobs Completed</p>
                    <p className="text-lg font-black mt-0.5">24</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Mobile Jobs */}
            <div className="flex justify-between items-center px-5 mt-7 mb-4">
              <h2 className="text-lg font-black text-slate-900">Available Jobs</h2>
              <button onClick={() => navigate("/job-find")} className="text-xs font-black text-blue-600 cursor-pointer">
                View All
              </button>
            </div>
            <div className="px-5">
              {loadingGigs ? (
                <div className="space-y-3">
                  <div className="h-24 bg-slate-200/80 animate-pulse rounded-2xl" />
                  <div className="h-24 bg-slate-200/80 animate-pulse rounded-2xl" />
                </div>
              ) : latestJobs.length === 0 ? (
                <div className="text-center py-10 bg-white border border-slate-200 rounded-2xl text-slate-400 text-sm">
                  <BriefcaseIcon className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                  No jobs available right now.
                </div>
              ) : (
                <div className="space-y-3">
                  {latestJobs.map((job) => (
                    <div
                      key={job.id}
                      onClick={() => navigate(`/job-find/${job.id}`)}
                      className="bg-white border border-slate-200/80 hover:border-blue-200 rounded-2xl p-4 shadow-xs active:scale-[0.99] transition-all duration-150 cursor-pointer flex justify-between items-center gap-3"
                    >
                      <div className="flex gap-3.5 min-w-0 items-center">
                        <div className="w-11 h-11 bg-slate-100 rounded-2xl flex items-center justify-center text-sm shrink-0 border border-slate-200/60">
                          <BriefcaseIcon className="w-5 h-5 text-slate-500" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-sm font-extrabold text-slate-900 leading-snug truncate">{job.title}</h3>
                          <p className="text-[11px] text-slate-400 mt-1 truncate">
                            {job.startDate || job.start_date || "Today"} • {job.time || "Flexible"}
                          </p>
                          <div className="flex items-center gap-1 mt-1 text-[11px] text-slate-400 truncate">
                            <MapPinIcon className="w-3 h-3 shrink-0" />
                            <span>{job.location}</span>
                          </div>
                        </div>
                      </div>
                      <span className="shrink-0 text-base font-black text-blue-600">
                        {job.paymentmodel === "bid" ? "Bids" : `₹${job.salary}`}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="px-5 mt-6 mb-8">
              <button
                onClick={() => navigate("/job-find")}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-extrabold py-3.5 rounded-2xl shadow-sm hover:shadow-md active:scale-98 transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <MagnifyingGlassIcon className="w-4 h-4" />
                <span>Find More Jobs</span>
              </button>
            </div>
          </div>
        </div>

        {/* ═══════════════ DESKTOP VIEW ═══════════════ */}
        <div className="hidden md:grid flex-grow max-w-7xl w-full mx-auto grid-cols-12 gap-6 p-6 overflow-hidden min-h-0 h-full">

          {/* LEFT: Account Sidebar (same as Account/Application pages) */}
          <div className="col-span-3 hidden md:block h-full overflow-hidden">
            <Sidebar />
          </div>
          {/* RIGHT: Main Dashboard Content */}
          <div className="col-span-9 flex flex-col gap-6 overflow-y-auto min-h-0 h-full pr-2 pb-8">

            {/* Greeting */}
            <div className="bg-white border border-slate-100 rounded-2xl px-6 py-5">
              <h1 className="text-2xl font-black text-slate-900">
                Hello, {displayName} 👋
              </h1>
              <p className="text-sm text-slate-500 mt-1">Welcome back. Here's a snapshot of your activity today.</p>
            </div>

            {/* Financial Overview */}
            <div className="bg-white border border-slate-100 rounded-2xl p-6">
              <p className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider mb-4">Financial Overview</p>
              <div className="grid grid-cols-12 gap-5 items-center">

                {/* Wallet Card */}
                <div className="col-span-7 bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-800 rounded-2xl p-5 text-white shadow-md relative overflow-hidden h-40 flex flex-col justify-between">
                  <div className="absolute -top-10 -right-10 w-28 h-28 rounded-full bg-white/5 pointer-events-none" />
                  <div className="absolute -bottom-6 -left-6 w-20 h-20 rounded-full bg-white/5 pointer-events-none" />
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="text-white/70 text-[10px] font-bold uppercase tracking-wider">Wallet Balance</p>
                      <p className="text-3xl font-black mt-0.5">₹3,450</p>
                    </div>
                    <button
                      onClick={() => toast.success("Withdrawal initiated! Processing in 2-3 business days.")}
                      className="bg-white text-blue-700 hover:bg-slate-100 font-extrabold text-xs px-3.5 py-2 rounded-xl shadow-sm hover:shadow active:scale-95 transition-all cursor-pointer"
                    >
                      Withdraw
                    </button>
                  </div>
                  <div className="border-t border-white/15 pt-2.5 flex justify-between items-center">
                    <span className="text-[10px] font-semibold text-white/60 tracking-wider">SECURE DIGITAL WALLET</span>
                    <span className="text-[10px] font-bold bg-white/10 px-2.5 py-0.5 rounded-full">ACTIVE</span>
                  </div>
                </div>

                {/* Stats */}
                <div className="col-span-5 grid grid-rows-2 gap-3.5 h-40">
                  {/* Total Earnings Card */}
                  <div className="bg-gradient-to-br from-indigo-50/60 via-white to-blue-50/30 border border-indigo-100/80 rounded-2xl px-4 py-3 flex justify-between items-center hover:shadow-xs hover:border-indigo-200 transition-all duration-200">
                    <div>
                      <p className="text-indigo-600 text-[10px] font-extrabold uppercase tracking-wider">Total Earnings</p>
                      <p className="text-xl font-black text-slate-800 mt-0.5">₹18,650</p>
                    </div>
                    <div className="w-9 h-9 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-sm shrink-0">
                      <BanknotesIcon className="w-5 h-5" />
                    </div>
                  </div>
                  {/* Jobs Completed Card */}
                  <div className="bg-gradient-to-br from-emerald-50/60 via-white to-teal-50/30 border border-emerald-100/80 rounded-2xl px-4 py-3 flex justify-between items-center hover:shadow-xs hover:border-emerald-200 transition-all duration-200">
                    <div>
                      <p className="text-emerald-600 text-[10px] font-extrabold uppercase tracking-wider">Jobs Completed</p>
                      <p className="text-xl font-black text-slate-800 mt-0.5">24</p>
                    </div>
                    <div className="w-9 h-9 rounded-xl bg-emerald-600 flex items-center justify-center text-white shadow-sm shrink-0">
                      <CheckBadgeIcon className="w-5 h-5" />
                    </div>
                  </div>
                </div>

              </div>
            </div>

            {/* Available Jobs */}
            <div className="bg-white border border-slate-100 rounded-2xl p-6">
              <div className="flex justify-between items-center mb-5">
                <h2 className="text-base font-extrabold text-slate-900">Available Jobs</h2>
                <button
                  onClick={() => navigate("/job-find")}
                  className="text-xs font-black text-blue-600 hover:text-blue-700 cursor-pointer shrink-0"
                >
                  View All
                </button>
              </div>

              {loadingGigs ? (
                <div className="space-y-3">
                  <div className="h-20 bg-slate-100 animate-pulse rounded-2xl" />
                  <div className="h-20 bg-slate-100 animate-pulse rounded-2xl" />
                  <div className="h-20 bg-slate-100 animate-pulse rounded-2xl" />
                </div>
              ) : latestJobs.length === 0 ? (
                <div className="text-center py-10 rounded-2xl bg-slate-50 border border-slate-100">
                  <BriefcaseIcon className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                  <p className="text-sm text-slate-400 font-semibold">No jobs available right now.</p>
                  <p className="text-xs text-slate-400 mt-1">Check back soon for new listings</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {latestJobs.map((job) => (
                    <div
                      key={job.id}
                      onClick={() => navigate(`/job-find/${job.id}`)}
                      className="bg-white border border-slate-200/80 hover:border-blue-200 rounded-2xl p-4 shadow-sm hover:shadow-md transition-all duration-150 cursor-pointer flex justify-between items-center gap-3"
                    >
                      <div className="flex gap-3.5 min-w-0 items-center">
                        <div className="w-11 h-11 bg-slate-100 rounded-2xl flex items-center justify-center shrink-0 border border-slate-200/60">
                          <BriefcaseIcon className="w-5 h-5 text-slate-500" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-sm font-extrabold text-slate-900 leading-snug truncate">{job.title}</h3>
                          <p className="text-[11px] text-slate-400 mt-1 truncate">
                            {job.startDate || job.start_date || "Today"} {job.time ? `- ${job.time}` : ""}
                          </p>
                          <div className="flex items-center gap-1 mt-1 text-[11px] text-slate-400 truncate">
                            <MapPinIcon className="w-3 h-3 shrink-0" />
                            <span>{job.location}</span>
                          </div>
                        </div>
                      </div>
                      <span className="shrink-0 text-base font-black text-blue-600">
                        {job.paymentmodel === "bid" ? "Bids" : `₹${job.salary}`}
                      </span>
                    </div>
                  ))}

                  <button
                    onClick={() => navigate("/job-find")}
                    className="w-full mt-1 bg-blue-600 hover:bg-blue-700 active:scale-[0.99] text-white font-extrabold py-3 rounded-2xl flex items-center justify-center gap-2 transition-all cursor-pointer"
                  >
                    <MagnifyingGlassIcon className="w-4 h-4" />
                    Find More Jobs
                  </button>
                </div>
              )}
            </div>

          </div>
        </div>

      </div>
    </div>
  );
}
