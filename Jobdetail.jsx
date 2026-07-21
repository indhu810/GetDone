import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import Navbar from "./Navbar";
import { fetchJob } from "../server/Jobserver";
import { supabase } from "../supabaseClient";
import { useAuth } from "../context/Usercontext";
import { toast } from "react-hot-toast";
import {
  HiOutlineLocationMarker,
  HiOutlineCalendar,
  HiOutlineClock,
  HiOutlineUsers,
  HiStar,
  HiOutlineBriefcase,
  HiOutlineShieldCheck,
  HiOutlineTrendingUp,
  HiOutlineCash,
  HiOutlineDocumentText,
  HiOutlineCreditCard,
  HiOutlineCheckCircle,
  HiArrowLeft,
  HiOutlineMap
} from "react-icons/hi";
import { formatCurrency, formatCurrencyWithUnit, CURRENCY_SYMBOL } from "../lib/currency";

function JobDetailContent() {
  const { id } = useParams();
  const navigate = useNavigate();


  const [currentJob, setCurrentJob] = useState(null);
  const [hasApplied, setHasApplied] = useState(false);
  const [appliedBidAmount, setAppliedBidAmount] = useState(0);
  const [showBidModal, setShowBidModal] = useState(false);
  const [modalBidAmount, setModalBidAmount] = useState(0);
  const [proposalMessage, setProposalMessage] = useState("");
  const [bidSuccess, setBidSuccess] = useState(false);

  const { user } = useAuth();

  useEffect(() => {
    fetchJobs();
  }, [id]);

  async function fetchJobs() {
    try {
      const data = await fetchJob(id);
      console.log(data);
      setCurrentJob(data);
      setHasApplied(false);
      setBidSuccess(false);
      setAppliedBidAmount(data.salary);
      setModalBidAmount(data.salary);
      setProposalMessage("");
    } catch (error) {
      console.log(error);
    }
  }

  useEffect(() => {
    if (!user || !currentJob) return;
    checkExistingApplication();
  }, [user, currentJob]);

  async function checkExistingApplication() {
    try {
      const { data: existing } = await supabase
        .from("applications")
        .select("*")
        .eq("user_id", user.id)
        .eq("job_id", currentJob.id)
        .maybeSingle();

      if (existing) {
        setHasApplied(true);
        setAppliedBidAmount(existing.bid_amount);
      }
    } catch (err) {
      console.error("Error checking existing application:", err);
    }
  }

  const handleOpenBidModal = () => {
    // Block job owners from opening the apply/bid modal on their own jobs
    if (isJobOwner) {
      toast.error("You cannot apply to your own job.");
      return;
    }
    setModalBidAmount(Number(appliedBidAmount) || currentJob.salary);
    setShowBidModal(true);
    setBidSuccess(false);
  };

  // Check if the currently logged-in user is the owner of this job.
  // If yes, they are blocked from applying (users cannot apply to their own postings).
  const isJobOwner = user && currentJob && user.id === currentJob.user_id;

  const handleSubmitBid = async (e) => {
    e.preventDefault();

    if (!user) {
      toast.error("Please login first");
      return;
    }

    // Defensive check: block submission if the current user owns this job
    if (isJobOwner) {
      toast.error("You cannot apply to your own job.");
      return;
    }

    // Read full profile row (tolerant to schema changes). If the
    // `profile_completed` column doesn't exist, the select will still
    // return the row and we treat a missing flag as incomplete.
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .maybeSingle();

    if (profileError) {
      // Log the error for debugging but redirect user to the completion
      // flow instead of presenting a fatal in-app error. This avoids
      // changing Supabase schema and keeps behavior safe.
      console.error("Profile check failed (tolerant):", profileError);
      navigate("/complete-profile", { state: { returnTo: `/job-find/${id}` } });
      return;
    }

    // If there's no profile row or the `profile_completed` flag is falsy
    // or missing, route the user to complete their profile.
    if (!profile || !profile.profile_completed) {
      navigate("/complete-profile", { state: { returnTo: `/job-find/${id}` } });
      return;
    }

    try {
      const { data: existing } = await supabase
        .from("applications")
        .select("*")
        .eq("user_id", user.id)
        .eq("job_id", currentJob.id)
        .maybeSingle();

      if (existing) {
        toast.error("Already applied for this job");
        return;
      }
      const { error } = await supabase.from("applications").insert({
        user_id: user.id,
        job_id: currentJob.id,
        bid_amount: modalBidAmount,
        proposal: proposalMessage,
        status: "pending",
      });

      if (error) {
        console.log(error);
        toast.error("Failed to submit bid");
        return;
      }

      setHasApplied(true);
      setAppliedBidAmount(modalBidAmount);
      setBidSuccess(true);
      toast.success("Application submitted successfully!");

    } catch (err) {
      console.error(err);
      toast.error("Failed to submit bid");
    }
  };

  // Show loading state while job data is being fetched
  if (!currentJob) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
        <Navbar />
        <div className="flex-grow flex items-center justify-center">
          <div className="text-slate-500 text-lg font-medium animate-pulse">Loading job details...</div>
        </div>
      </div>
    );
  }

  const bidStats = currentJob.bidStats || {
    totalApplications: currentJob.applied || 0,
    lowestBid: currentJob.salary || 0,
    highestBid: currentJob.salary || 0,
    averageBid: currentJob.salary || 0,
  };

  const dynamicAppliedCount = hasApplied ? currentJob.applied + 1 : currentJob.applied;
  const dynamicTotalBids = hasApplied ? bidStats.totalApplications + 1 : bidStats.totalApplications;

  const dynamicStats = () => {
    if (!hasApplied) return bidStats;
    const lowest = Math.min(bidStats.lowestBid, appliedBidAmount);
    const highest = Math.max(bidStats.highestBid, appliedBidAmount);
    const avg = dynamicTotalBids > 0
      ? Math.round((bidStats.averageBid * bidStats.totalApplications + appliedBidAmount) / dynamicTotalBids)
      : appliedBidAmount;
    return {
      totalApplications: dynamicTotalBids,
      lowestBid: lowest,
      highestBid: highest,
      averageBid: avg
    };
  };

  const activeStats = dynamicStats();

  return (
    <div className={`min-h-screen bg-slate-50 text-slate-800 flex flex-col font-sans pb-40 md:pb-28 ${user ? "pt-safe-top" : "pt-0"}`}>
      <Navbar />

      <div className="max-w-7xl mx-auto px-4 py-6 w-full flex-grow">
        {/* Back Button */}
        <button
          onClick={() => navigate("/job-find")}
          className="flex items-center gap-2 text-slate-600 hover:text-blue-600 font-semibold mb-6 transition-colors duration-200 focus:outline-none cursor-pointer"
        >
          <HiArrowLeft className="text-lg" />
          <span>Back to Jobs</span>
        </button>

        {/* Ownership notice: show when the logged-in user is viewing their own job */}
        {isJobOwner && (
          <div className="mb-6 bg-amber-50 border border-amber-200 text-amber-800 px-5 py-4 rounded-2xl flex items-center gap-3 shadow-sm animate-fade-in">
            <HiOutlineShieldCheck className="text-2xl text-amber-600 shrink-0" />
            <span className="font-semibold">You cannot apply to your own job.</span>
          </div>
        )}

        {/* Applied Alert Banner */}
        {hasApplied && (
          <div className="mb-6 bg-green-50 border border-green-200 text-green-800 px-5 py-4 rounded-2xl flex items-center justify-between shadow-sm animate-fade-in">
            <div className="flex items-center gap-3">
              <HiOutlineCheckCircle className="text-2xl text-green-600 shrink-0" />
              <div>
                <span className="font-bold">Application Sent!</span>
              </div>
            </div>
            <button
              onClick={handleOpenBidModal}
              className="text-sm font-semibold text-blue-600 hover:text-blue-700 bg-white border border-blue-200 rounded-lg px-3 py-1.5 transition-colors cursor-pointer"
            >
              Edit Bid
            </button>
          </div>
        )}

        {/* Main Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">

          {/* Left Column */}
          <div className="lg:col-span-8 space-y-6">

            {/* Job Header Card */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                <div>
                  <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 leading-tight">
                    {currentJob.title}
                  </h1>
                  <div className="flex items-center gap-3 mt-3 flex-wrap">
                    <span className="font-semibold text-slate-700">{currentJob.company}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-y-2 gap-x-4 mt-5 text-sm text-slate-600">
                    <div className="flex items-center gap-1.5">
                      <HiOutlineLocationMarker className="text-slate-400 text-lg" />
                      <span>{currentJob.location}</span>
                    </div>
                    <div className="hidden md:inline text-slate-300">•</div>
                    <div className="flex items-center gap-1.5">
                      <HiOutlineCalendar className="text-slate-400 text-lg" />
                      <span>Starts: {currentJob.startDate}</span>
                    </div>
                    <div className="hidden md:inline text-slate-300">•</div>
                    <div className="flex items-center gap-1.5">
                      <HiOutlineClock className="text-slate-400 text-lg" />
                      <span>{currentJob.time} ({currentJob.duration})</span>
                    </div>
                  </div>
                </div>
                <div className="md:text-right shrink-0 mt-2 md:mt-0">
                  <p className="text-xs text-slate-400 font-semibold uppercase tracking-wider">Salary Budget</p>
                  <p className="text-3xl font-extrabold text-blue-600">{formatCurrency(currentJob.salary)}</p>
                  <p className="text-xs text-slate-500">{currentJob.paymentmodel}</p>
                </div>
              </div>
            </div>

            {/* Quick Info */}
            <div className="bg-white border border-slate-200 rounded-2xl p-4 md:p-6 shadow-sm">
              <h2 className="text-lg font-bold text-slate-900 mb-4">Quick Job Highlights</h2>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
                <div className="bg-slate-50 p-3 md:p-4 rounded-xl border border-slate-100">
                  <div className="flex items-center gap-1.5 text-blue-600 mb-1 flex-wrap">
                    <HiOutlineUsers className="text-lg md:text-xl shrink-0" />
                    <span className="text-[10px] md:text-xs font-semibold text-slate-500">Workers Needed</span>
                  </div>
                  <p className="text-base md:text-lg font-bold text-slate-900">{currentJob.workersNeeded}</p>
                </div>
                <div className="bg-slate-50 p-3 md:p-4 rounded-xl border border-slate-100">
                  <div className="flex items-center gap-1.5 text-blue-600 mb-1 flex-wrap">
                    <HiOutlineDocumentText className="text-lg md:text-xl shrink-0" />
                    <span className="text-[10px] md:text-xs font-semibold text-slate-500">Applications</span>
                  </div>
                  <p className="text-base md:text-lg font-bold text-slate-900">{dynamicAppliedCount} applied</p>
                </div>
                <div className="bg-slate-50 p-3 md:p-4 rounded-xl border border-slate-100">
                  <div className="flex items-center gap-1.5 text-blue-600 mb-1 flex-wrap">
                    <HiOutlineBriefcase className="text-lg md:text-xl shrink-0" />
                    <span className="text-[10px] md:text-xs font-semibold text-slate-500">Job Type</span>
                  </div>
                  <p className="text-base md:text-lg font-bold text-slate-900">{currentJob.jobtype}</p>
                </div>
                <div className="bg-slate-50 p-3 md:p-4 rounded-xl border border-slate-100">
                  <div className="flex items-center gap-1.5 text-blue-600 mb-1 flex-wrap">
                    <HiOutlineShieldCheck className="text-lg md:text-xl shrink-0" />
                    <span className="text-[10px] md:text-xs font-semibold text-slate-500">Hiring Status</span>
                  </div>
                  <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[9px] md:text-xs font-medium bg-green-100 text-green-800">
                    ● {currentJob.status}
                  </span>
                </div>
              </div>
            </div>

            {/* Job Description */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
              <h2 className="text-xl font-bold text-slate-900 mb-4">Job Description</h2>
              <p className="text-slate-600 leading-relaxed mb-6">{currentJob.description}</p>
              <h3 className="font-bold text-slate-900 mb-3">Key Responsibilities:</h3>
              <ul className="space-y-3">
                {currentJob.responsibilities.map((resp, index) => (
                  <li key={index} className="flex items-start gap-2.5 text-slate-600 text-sm">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-600 mt-2 shrink-0"></span>
                    <span>{resp}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Requirements */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
              <h2 className="text-xl font-bold text-slate-900 mb-4">Requirements & Qualifications</h2>
              <ul className="space-y-3">
                {currentJob.requirements.map((req, index) => (
                  <li key={index} className="flex items-start gap-2.5 text-slate-600 text-sm">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-600 mt-2 shrink-0"></span>
                    <span>{req}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Location */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
              <h2 className="text-xl font-bold text-slate-900 mb-2">Location</h2>
              <p className="text-slate-600 text-sm mb-4 flex items-start gap-2">
                <HiOutlineLocationMarker className="text-slate-400 text-lg mt-0.5 shrink-0" />
                <span>{currentJob.fulladdress}</span>
              </p>
              <div className="w-full h-60 rounded-xl border border-slate-200 overflow-hidden shadow-inner">
                <iframe
                  title="Job Location Map"
                  width="100%"
                  height="100%"
                  className="border-0 w-full h-full"
                  loading="lazy"
                  src={`https://maps.google.com/maps?q=${encodeURIComponent(currentJob.fulladdress || currentJob.location)}&t=&z=15&ie=UTF8&iwloc=&output=embed`}
                ></iframe>
              </div>
              <div className="mt-4 flex justify-start">
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(currentJob.fulladdress || currentJob.location)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:text-blue-700 bg-blue-50 hover:bg-blue-100 px-4 py-2 rounded-xl transition-colors duration-200 cursor-pointer"
                >
                  Open in Google Maps
                </a>
              </div>
            </div>

          </div>

          {/* Right Column (Sidebar) */}
          <div className="lg:col-span-4 space-y-6">

            {/* Payment Details */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
              <h2 className="text-lg font-bold text-slate-900 mb-4 flex items-center gap-2 pb-3 border-b border-slate-100">
                <HiOutlineCash className="text-blue-600 text-xl" />
                <span>Payment Details</span>
              </h2>
              <div className="space-y-4">
                <div>
                  <label className="text-xs text-slate-400 font-semibold uppercase tracking-wider block mb-0.5">Salary Rate</label>
                  <p className="text-xl font-bold text-slate-900">{formatCurrencyWithUnit(currentJob.salary, currentJob.paymentmodel)}</p>
                </div>
                <div>
                  <label className="text-xs text-slate-400 font-semibold uppercase tracking-wider block mb-0.5">Payment Method</label>
                  <p className="text-slate-700 text-sm font-medium flex items-center gap-2">
                    <HiOutlineCreditCard className="text-slate-400 text-lg" />
                    {currentJob.paymentmethod}
                  </p>
                </div>
                <div>
                  <label className="text-xs text-slate-400 font-semibold uppercase tracking-wider block mb-0.5">Release Terms</label>
                  <p className="text-slate-600 text-xs leading-relaxed bg-blue-50/50 border border-blue-100/50 rounded-xl p-3 mt-1">
                    {currentJob.paymentreleaseinfo}
                  </p>
                </div>
              </div>
            </div>

            {/* Employer Profile */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
              <h2 className="text-lg font-bold text-slate-900 mb-4 pb-3 border-b border-slate-100">Employer Profile</h2>
              <div className="space-y-4">
                <div>
                  <h3 className="font-extrabold text-slate-900 text-base">{currentJob.company}</h3>
                  <div className="flex items-center gap-1.5 mt-1.5">
                    <span className="text-xs text-slate-500">Verified Partner</span>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4 pt-2">
                  <div className="bg-slate-50/70 p-3 rounded-xl border border-slate-100">
                    <span className="text-xs text-slate-400 block mb-0.5">Jobs Posted</span>
                    <span className="text-sm font-bold text-slate-900">{currentJob.employerjobsposted}</span>
                  </div>
                  <div className="bg-slate-50/70 p-3 rounded-xl border border-slate-100">
                    <span className="text-xs text-slate-400 block mb-0.5">Completion Rate</span>
                    <span className="text-sm font-bold text-green-600">{currentJob.employercompletionrate}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Conditional Bid Statistics / GetDone Guarantee Card */}
            {currentJob.paymentmodel !== "bid" ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm animate-fade-in">
                <h2 className="text-lg font-bold text-slate-900 mb-4 flex items-center gap-2 pb-3 border-b border-slate-100">
                  <HiOutlineShieldCheck className="text-emerald-600 text-xl" />
                  <span>GetDone Guarantee</span>
                </h2>
                <div className="space-y-4">
                  <div className="flex gap-3">
                    <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 mt-0.5">
                      <HiOutlineShieldCheck className="text-lg" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-slate-900">Payment Protection</h4>
                      <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                        {currentJob.paymentmodel === "fixed"
                          ? `The fixed budget of ${formatCurrency(currentJob.salary)} is fully verified. Payment is released safely upon task completion.`
                          : `The set rate of ${formatCurrencyWithUnit(currentJob.salary, currentJob.paymentmodel)} is fully verified. Payment is released safely upon task completion.`}
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-3">
                    <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 mt-0.5">
                      <HiOutlineCheckCircle className="text-lg" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-slate-900">No Bidding Required</h4>
                      <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                        {currentJob.paymentmodel === "fixed"
                          ? "This is a fixed-price contract. Simply apply to this job; your rate is automatically locked to the client's budget."
                          : `This is a fixed-rate contract. Simply apply to this job; your rate is automatically locked to ${formatCurrencyWithUnit(currentJob.salary, currentJob.paymentmodel)}.`}
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-3">
                    <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0 mt-0.5">
                      <HiOutlineDocumentText className="text-lg" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-slate-900">Stand Out Proposal</h4>
                      <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                        Since pricing is fixed, clients choose candidates based on their short proposal message and profile rating.
                      </p>
                    </div>
                  </div>
                </div>
                <div className="bg-slate-50 rounded-xl p-3 border border-slate-100 mt-4 text-[11px] text-slate-500 leading-normal">
                  All fixed-rate jobs on GetDone are protected by our secure contracting guidelines. Never accept outside payments.
                </div>
              </div>
            ) : (
              <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
                <h2 className="text-lg font-bold text-slate-900 mb-4 flex items-center gap-2 pb-3 border-b border-slate-100">
                  <HiOutlineTrendingUp className="text-blue-600 text-xl" />
                  <span>Bid Statistics</span>
                </h2>
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-slate-500">Total Bidders</span>
                    <span className="font-bold text-slate-950">{activeStats.totalApplications}</span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-slate-500">Lowest Bid</span>
                    <span className="font-bold text-slate-950">{formatCurrencyWithUnit(activeStats.lowestBid, currentJob.paymentmodel || 'day')}</span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-slate-500">Average Bid</span>
                    <span className="font-bold text-blue-600">{formatCurrencyWithUnit(activeStats.averageBid, currentJob.paymentmodel || 'day')}</span>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-slate-500">Highest Bid</span>
                    <span className="font-bold text-slate-950">{formatCurrencyWithUnit(activeStats.highestBid, currentJob.paymentmodel || 'day')}</span>
                  </div>
                </div>
                <div className="bg-slate-50 rounded-xl p-3 border border-slate-100 mt-4 text-[11px] text-slate-500 leading-normal">
                  Bidding statistics represent active bids placed by workers on GetDone for this gig. You can bid higher or lower than the client's budget.
                </div>
              </div>
            )}

          </div>
        </div>
      </div>

      <div className="fixed bottom-16 md:bottom-0 left-0 right-0 z-40 bg-white border-t border-slate-200 shadow-[0_-8px_24px_rgba(0,0,0,0.05)] py-3 px-4 md:py-4 md:px-6">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-2">
          <div>
            <span className="text-slate-400 text-[10px] md:text-xs uppercase tracking-wider font-semibold block">Employer Budget</span>
            <div className="flex items-baseline gap-1">
              <span className="text-xl md:text-2xl font-extrabold text-slate-900">{formatCurrency(currentJob.salary)}</span>
              <span className="text-slate-500 text-[10px] md:text-xs">/ {currentJob.paymentmodel}</span>
            </div>
          </div>
          {isJobOwner ? (
            <div className="px-4 py-2.5 md:px-8 md:py-3.5 text-sm rounded-xl font-bold bg-gray-200 text-gray-500 cursor-not-allowed shrink-0 select-none">
              Your Job — Cannot Apply
            </div>
          ) : hasApplied ? (
            <div className="px-4 py-2.5 md:px-8 md:py-3.5 text-sm rounded-xl font-bold bg-gray-300 text-gray-500 cursor-not-allowed shrink-0 select-none">
              Applied
            </div>
          ) : (
            <button
              onClick={handleOpenBidModal}
              className="px-4 py-2.5 md:px-8 md:py-3.5 text-sm rounded-xl font-bold shadow-md transition-all duration-200 bg-blue-600 text-white hover:bg-blue-700 hover:shadow-lg cursor-pointer shrink-0"
            >
              {currentJob.paymentmodel === "bid" ? "Place Bid" : "Apply Now"}
            </button>
          )}
        </div>
      </div>

      {/* Bid Modal */}
      {showBidModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fade-in">
          <div
            className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 overflow-hidden relative"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Close button */}
            <button
              onClick={() => { setShowBidModal(false); setBidSuccess(false); }}
              className="absolute top-4 right-4 text-slate-400 hover:text-slate-700 w-8 h-8 rounded-full flex items-center justify-center bg-slate-50 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              ✕
            </button>

            {bidSuccess ? (
              /* Success State */
              <div className="py-8 text-center flex flex-col items-center justify-center animate-fade-in">
                <div className="w-16 h-16 bg-green-100 text-green-600 rounded-full flex items-center justify-center text-3xl mb-4 animate-bounce">
                  ✓
                </div>
                <h3 className="text-2xl font-extrabold text-slate-900">Success!</h3>
                <p className="text-slate-500 text-sm mt-2 px-6">
                  Your bid has been successfully submitted to{" "}
                  <span className="font-semibold">{currentJob.company}</span>.
                </p>
                <div className="mt-6 bg-slate-50 border border-slate-100 px-6 py-3 rounded-2xl">
                  <span className="text-xs text-slate-400 uppercase tracking-wider block">Submitted Bid</span>
                  <span className="text-xl font-bold text-slate-900">
                    {formatCurrencyWithUnit(modalBidAmount, currentJob.paymentmodel)}
                  </span>
                </div>
                <div className="flex gap-3 mt-6">
                  <button
                    onClick={() => navigate("/account/application")}
                    className="flex-1 bg-blue-600 text-white text-sm font-medium py-2.5 px-4 rounded-lg hover:bg-blue-700 transition"
                  >
                    Applications
                  </button>
                  <button
                    onClick={() => navigate("/job-find")}
                    className="flex-1 bg-white text-slate-700 text-sm font-medium py-2.5 px-4 rounded-lg border border-slate-300 hover:bg-slate-50 transition"
                  >
                    Find Jobs
                  </button>
                </div>
              </div>
            ) : (
              /* Input Form State */
              <div className="animate-fade-in">
                <h3 className="text-xl font-extrabold text-slate-900 mb-2">
                  {currentJob.paymentmodel === "bid" ? "Place Your Bid" : "Apply for Job"}
                </h3>
                <p className="text-slate-500 text-xs mb-6">
                  {currentJob.paymentmodel === "bid"
                    ? "Submit your rate proposal. You can match the budget, or bid competitive rates."
                    : `Apply with the client's set rate of ${formatCurrencyWithUnit(currentJob.salary, currentJob.paymentmodel)}.`}
                </p>

                <div className="space-y-5">
                  <div>
                    <label className="text-xs text-slate-500 font-bold block mb-2">
                      {currentJob.paymentmodel === "hour" 
                        ? `Your Hourly Rate (${CURRENCY_SYMBOL})` 
                        : currentJob.paymentmodel === "day" 
                        ? `Your Daily Rate (${CURRENCY_SYMBOL})` 
                        : currentJob.paymentmodel === "fixed"
                        ? `Your Fixed Rate (${CURRENCY_SYMBOL})`
                        : `Your Bid Rate (${CURRENCY_SYMBOL})`}
                    </label>
                    <div className="relative">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-lg font-bold text-slate-400">{CURRENCY_SYMBOL}</span>
                      <input
                        type="number"
                        required
                        min="100"
                        readOnly={currentJob.paymentmodel == "fixed" || currentJob.paymentmodel == "day" || currentJob.paymentmodel == "hour"}
                        value={String(modalBidAmount)}
                        onChange={(e) => setModalBidAmount(Number(e.target.value))}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl py-3 pl-8 pr-4 font-bold text-slate-900 text-lg focus:outline-none focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-100 transition-all"
                      />
                    </div>
                    <div className="flex justify-between mt-2 text-[11px] text-slate-500">
                      <span>Job Budget: {formatCurrency(currentJob.salary)}</span>
                      <span
                        className="cursor-pointer text-blue-600 hover:underline"
                        onClick={() => setModalBidAmount(currentJob.salary)}
                      >
                        Match Budget
                      </span>
                    </div>
                  </div>

                  <div>
                    <label className="text-xs text-slate-500 font-bold block mb-2">
                      Add a Short Proposal (Optional)
                    </label>
                    <textarea
                      rows="3"
                      value={proposalMessage}
                      onChange={(e) => setProposalMessage(e.target.value)}
                      placeholder="E.g., Hi! I have 2 years of experience and am available immediately. I have standard uniform ready."
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-slate-800 text-sm focus:outline-none focus:border-blue-500 focus:bg-white focus:ring-2 focus:ring-blue-100 transition-all placeholder:text-slate-400 resize-none"
                    ></textarea>
                  </div>

                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={handleSubmitBid}
                      disabled={!modalBidAmount || modalBidAmount < 100}
                      className="w-full bg-blue-600 text-white font-bold py-3.5 px-4 rounded-xl shadow-md hover:bg-blue-700 hover:shadow-lg transition-all duration-200 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {currentJob.paymentmodel === "bid" ? "Place Your Bid" : "Submit Application"}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function JobDetail() {
  return <JobDetailContent />;
}
