import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../supabaseClient";
import { useAuth } from "../context/Usercontext";
import { getOrCreateConversation } from "../server/Chatserver";
import {
  getRatingsSummaryForWorkers,
  beginTracking,
  confirmCompletion,
  reopenWork,
  raiseDispute,
  cancelTracking,
  closeBooking,
  setFinalCost,
} from "../server/Jobserver";
import { toast } from "react-hot-toast";
import { Link } from "react-router-dom";
import {
  BriefcaseIcon,
  MapPinIcon,
  CurrencyRupeeIcon,
  CalendarDaysIcon,
  UserGroupIcon,
  CheckIcon,
  XMarkIcon,
  ChatBubbleLeftRightIcon,
} from "@heroicons/react/24/outline";
import {
  CheckCircleIcon,
  XCircleIcon,
  ClockIcon,
  LockClosedIcon
} from "@heroicons/react/24/solid";
import { formatCurrency, formatCurrencyWithUnit } from "../lib/currency";
import RatingForm from "./RatingForm";
import StatusTracker from "./StatusTracker";

export default function MyPostedJobs() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedJob, setSelectedJob] = useState(null);
  const [applicants, setApplicants] = useState([]);
  const [loadingApplicants, setLoadingApplicants] = useState(false);
  const [closingJobId, setClosingJobId] = useState(null);
  const [refreshingRating, setRefreshingRating] = useState(false);
  const [trackingBusyId, setTrackingBusyId] = useState(null);

  // 1. Fetch Employer's Posted Jobs
  const fetchPostedJobs = async () => {
    if (!user?.id) return;
    setLoading(true);
    try {
      // Fetch jobs
      const { data: jobsData, error: jobsErr } = await supabase
        .from("jobs")
        .select("*")
        .eq("user_id", user.id)
        .order("createdat", { ascending: false });

      if (jobsErr) throw jobsErr;

      // Fetch applications counts for each job
      const updatedJobs = await Promise.all(
        (jobsData || []).map(async (job) => {
          const { count, error: countErr } = await supabase
            .from("applications")
            .select("*", { count: "exact", head: true })
            .eq("job_id", job.id);

          return {
            ...job,
            applicantsCount: countErr ? 0 : count,
          };
        })
      );

      setJobs(updatedJobs);
    } catch (err) {
      console.error("Error fetching posted jobs:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPostedJobs();
  }, [user]);

  // 2. Fetch Applicants for a selected job
  const handleViewApplicants = async (job) => {
    setSelectedJob(job);
    setLoadingApplicants(true);
    try {
      const { data, error } = await supabase
        .from("applications")
        .select(`
          *,
          profiles:user_id(id, full_name, rating)
        `)
        .eq("job_id", job.id)
        .order("created_at", { ascending: false });

      if (error) throw error;
      // fetch ratings summary for these applicants' worker ids
      const workerIds = (data || []).map((d) => d.user_id).filter(Boolean);
      let summaries = {};
      try {
        summaries = await getRatingsSummaryForWorkers(workerIds);
      } catch (err) {
        console.warn("Failed to fetch rating summaries:", err);
      }

      const enriched = (data || []).map((app) => ({
        ...app,
        profiles: {
          ...(app.profiles || {}),
          rating: summaries[app.user_id]?.avg || null,
          reviews_count: summaries[app.user_id]?.count || 0,
        },
      }));

      setApplicants(enriched);
    } catch (err) {
      console.error("Error fetching applicants:", err);
    } finally {
      setLoadingApplicants(false);
    }
  };

  // Helper to create notifications
  const triggerNotification = async (workerId, title, messageText, type, referenceId) => {
    try {
      await supabase.from("notifications").insert([
        {
          user_id: workerId,
          title,
          message: messageText,
          type,
          reference_id: referenceId,
          is_read: false,
        },
      ]);
    } catch (err) {
      console.error("Error inserting notification:", err);
    }
  };

  // 3. Accept Application Handler
  const handleAccept = async (appId, workerId) => {
    try {
      const { error } = await supabase
        .from("applications")
        .update({ status: "selected" }) // 'selected' matches the worker-side 'Selected' status configuration
        .eq("id", appId);

      if (error) throw error;

      // Kick off the tracking process (accepted -> ...)
      const tracked = await beginTracking(appId, user.id, workerId, selectedJob.title);

      // Update local state
      setApplicants((prev) =>
        prev.map((app) =>
          app.id === appId
            ? { ...app, status: "selected", tracking_status: tracked.tracking_status, accepted_at: tracked.accepted_at }
            : app
        )
      );

      // Create notification for worker
      await triggerNotification(
        workerId,
        "Job Application Selected!",
        `Congratulations! Your application for "${selectedJob.title}" has been accepted.`,
        "worker_accepted",
        String(selectedJob.id)
      );

      toast.success("Applicant accepted successfully!");
    } catch (err) {
      console.error("Error accepting applicant:", err);
      toast.error("Failed to accept applicant.");
    }
  };

  // Helper to apply a tracking update to local state
  const applyTrackingUpdate = (appId, updated) => {
    setApplicants((prev) => prev.map((app) => (app.id === appId ? { ...app, ...updated } : app)));
  };

  // 3b. Confirm the worker's completion request
  const handleConfirmCompletion = async (app) => {
    setTrackingBusyId(app.id);
    try {
      const updated = await confirmCompletion(app.id, user.id, app.user_id, selectedJob.title);
      applyTrackingUpdate(app.id, updated);
      toast.success("Job marked as completed!");
    } catch (err) {
      console.error("Error confirming completion:", err);
      toast.error(err.message || "Failed to confirm completion.");
    } finally {
      setTrackingBusyId(null);
    }
  };

  // 3c. Send it back to in-progress if not actually done
  const handleReopen = async (app) => {
    setTrackingBusyId(app.id);
    try {
      const updated = await reopenWork(app.id, user.id, app.user_id, selectedJob.title);
      applyTrackingUpdate(app.id, updated);
      toast.success("Sent back to in-progress.");
    } catch (err) {
      console.error("Error reopening job:", err);
      toast.error(err.message || "Failed to reopen job.");
    } finally {
      setTrackingBusyId(null);
    }
  };

  // 3d. Raise a dispute
  const handleReportIssue = async (app, reason) => {
    setTrackingBusyId(app.id);
    try {
      const updated = await raiseDispute(app.id, user.id, app.user_id, selectedJob.title, reason);
      applyTrackingUpdate(app.id, updated);
      toast.success("Dispute raised.");
    } catch (err) {
      console.error("Error raising dispute:", err);
      toast.error(err.message || "Failed to raise dispute.");
    } finally {
      setTrackingBusyId(null);
    }
  };

  // 3e. Cancel the booking
  const handleCancelBooking = async (app, reason) => {
    setTrackingBusyId(app.id);
    try {
      const updated = await cancelTracking(app.id, user.id, app.user_id, selectedJob.title, reason);
      applyTrackingUpdate(app.id, updated);
      toast.success("Booking cancelled.");
    } catch (err) {
      console.error("Error cancelling booking:", err);
      toast.error(err.message || "Failed to cancel booking.");
    } finally {
      setTrackingBusyId(null);
    }
  };

  // 3f. Close the booking after payment
  const handleCloseBooking = async (app) => {
    setTrackingBusyId(app.id);
    try {
      const updated = await closeBooking(app.id, user.id, app.user_id, selectedJob.title);
      applyTrackingUpdate(app.id, updated);
      toast.success("Booking closed.");
    } catch (err) {
      console.error("Error closing booking:", err);
      toast.error(err.message || "Failed to close booking.");
    } finally {
      setTrackingBusyId(null);
    }
  };

  // 3g. Hirer sets/edits the final cost before paying
  const handleSetFinalCost = async (app, amount) => {
    try {
      const updated = await setFinalCost(app.id, user.id, amount);
      applyTrackingUpdate(app.id, updated);
      toast.success("Final cost saved.");
    } catch (err) {
      console.error("Error setting final cost:", err);
      toast.error(err.message || "Failed to save final cost.");
    }
  };

  // 3h. Called by PaymentButton once Razorpay verification succeeds
  const handlePaid = (app, updatedApplication) => {
    if (updatedApplication) applyTrackingUpdate(app.id, updatedApplication);
  };

  // 4. Reject Application Handler
  const handleReject = async (appId, workerId) => {
    try {
      const { error } = await supabase
        .from("applications")
        .update({ status: "rejected" })
        .eq("id", appId);

      if (error) throw error;

      // Update local state
      setApplicants((prev) =>
        prev.map((app) => (app.id === appId ? { ...app, status: "rejected" } : app))
      );

      // Create notification for worker
      await triggerNotification(
        workerId,
        "Job Application Update",
        `Your application for "${selectedJob.title}" was not selected.`,
        "worker_rejected",
        String(selectedJob.id)
      );

      toast.success("Applicant rejected.");
    } catch (err) {
      console.error("Error rejecting applicant:", err);
      toast.error("Failed to reject applicant.");
    }
  };

  // 5. Message Applicant (Start Chat)
  const handleMessage = async (worker) => {
    if (!selectedJob || !user?.id || !worker?.id) return;

    try {
      const conversation = await getOrCreateConversation(
        selectedJob.id,
        worker.id,
        user.id
      );

      if (conversation?.id) {
        navigate(`/account/chat/${conversation.id}`);
      } else {
        toast.error("Failed to start or retrieve conversation.");
      }
    } catch (err) {
      console.error("Error starting chat:", err);
      toast.error(err.message);
    }
  };

  // 6. Close Job Handler
  const handleCloseJob = async (job) => {
    const confirmed = window.confirm(
      `Are you sure you want to close "${job.title}"? This cannot be undone.`
    );
    if (!confirmed) return;

    setClosingJobId(job.id);
    try {
      // STEP 1 — Update job status to 'closed'
      const { error: jobErr } = await supabase
        .from("jobs")
        .update({ status: "closed" })
        .eq("id", job.id);

      if (jobErr) throw jobErr;

      // STEP 2 — Get all applicants for this job
      const { data: apps, error: appsErr } = await supabase
        .from("applications")
        .select("user_id, status")
        .eq("job_id", job.id);

      if (appsErr) throw appsErr;

      // STEP 3 — Send notifications based on applicant status
      const notifications = (apps || []).map((app) => {
        if (app.status === "selected") {
          return {
            user_id: app.user_id,
            title: "Job Completed",
            message: `You were selected for "${job.title}". The employer has closed the job.`,
            type: "job_closed",
            reference_id: String(job.id),
            is_read: false,
          };
        }
        // pending or any other status
        return {
          user_id: app.user_id,
          title: "Job Closed",
          message: `The job "${job.title}" has been closed. You were not selected.`,
          type: "job_closed",
          reference_id: String(job.id),
          is_read: false,
        };
      });

      if (notifications.length > 0) {
        const { error: notifErr } = await supabase
          .from("notifications")
          .insert(notifications);

        if (notifErr) {
          console.error("Error inserting close-job notifications:", notifErr);
        }
      }

      // STEP 4 — Update local state instantly
      setJobs((prev) =>
        prev.map((j) => (j.id === job.id ? { ...j, status: "closed" } : j))
      );

      // If currently viewing this job's applicants, update selectedJob too
      if (selectedJob?.id === job.id) {
        setSelectedJob((prev) => ({ ...prev, status: "closed" }));
      }

      toast.success("Job closed successfully. All applicants have been notified.");
    } catch (err) {
      console.error("Error closing job:", err);
      toast.error("Failed to close job. Please try again.");
    } finally {
      setClosingJobId(null);
    }
  };

  if (loading) {
    return (
      <div className="p-10 text-center text-slate-500 font-semibold">
        Loading Posted Jobs...
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-slate-50 overflow-hidden">
      {!selectedJob ? (
        /* JOBS LIST VIEW */
        <div className="flex-1 p-4 md:p-6 pb-28 md:pb-6 overflow-y-auto space-y-4 md:space-y-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-100 text-blue-600 rounded-xl flex items-center justify-center">
              <BriefcaseIcon className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">My Posted Jobs</h1>
              <p className="text-xs text-slate-500">Manage your jobs and review applicants.</p>
            </div>
          </div>

          {jobs.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-slate-400">
              You haven't posted any jobs yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {jobs.map((job) => {
                const isClosed = job.status === "closed";
                const isClosing = closingJobId === job.id;

                return (
                  <div
                    key={job.id}
                    className={`bg-white border rounded-2xl p-5 shadow-sm hover:shadow-md transition duration-200 flex flex-col md:flex-row md:items-center md:justify-between gap-4 ${isClosed ? "border-slate-300 opacity-75" : "border-slate-200"
                      }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <h3 className="font-extrabold text-slate-900 text-base">{job.title}</h3>
                        {isClosed && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-50 border border-red-200 text-red-600">
                            <LockClosedIcon className="w-3 h-3" />
                            Closed
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-400 font-semibold uppercase">{job.company}</p>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-500">
                        <span className="flex items-center gap-1">
                          <MapPinIcon className="w-3.5 h-3.5 text-slate-400" />
                          {job.location}
                        </span>
                        <span className="flex items-center gap-1 font-bold text-blue-600">
                          <CurrencyRupeeIcon className="w-3.5 h-3.5" />
                          {formatCurrencyWithUnit(job.salary, job.paymentmodel)}
                        </span>
                        <span className="flex items-center gap-1">
                          <CalendarDaysIcon className="w-3.5 h-3.5 text-slate-400" />
                          {new Date(job.createdat).toLocaleDateString()}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-col md:flex-row items-start md:items-center justify-between md:justify-end gap-3 md:gap-2 border-t md:border-t-0 pt-3 md:pt-0">
                      <span className="flex items-center gap-1.5 bg-slate-100 text-slate-700 px-3 py-1.5 rounded-full text-[10px] md:text-xs font-semibold w-fit">
                        <UserGroupIcon className="w-3.5 h-3.5 md:w-4 md:h-4 text-slate-500" />
                        {job.applicantsCount} Applicants
                      </span>
                      <div className="flex gap-2 w-full md:w-auto mt-1 md:mt-0">
                        <button
                          onClick={() => handleViewApplicants(job)}
                          className="flex-1 md:flex-none flex justify-center items-center bg-blue-600 hover:bg-blue-700 text-white font-bold text-[10px] md:text-xs px-3 md:px-4 py-2 md:py-2.5 rounded-xl transition shadow-sm whitespace-nowrap"
                        >
                          View Applicants
                        </button>
                        {!isClosed && (
                          <button
                            onClick={() => handleCloseJob(job)}
                            disabled={isClosing}
                            className="flex-1 md:flex-none flex items-center justify-center gap-1 bg-red-50 hover:bg-red-100 text-red-600 font-bold text-[10px] md:text-xs px-3 md:px-3.5 py-2 md:py-2.5 rounded-xl border border-red-200 transition disabled:opacity-50 whitespace-nowrap"
                          >
                            <LockClosedIcon className="w-3 md:w-3.5 h-3 md:h-3.5" />
                            {isClosing ? "Closing..." : "Close Job"}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* APPLICANTS DETAILS VIEW */
        <div className="flex-1 flex flex-col h-full overflow-hidden bg-slate-50">
          <div className="p-4 bg-white border-b border-slate-200 shrink-0 flex items-center justify-between">
            <button
              onClick={() => {
                setSelectedJob(null);
                setApplicants([]);
                fetchPostedJobs();
              }}
              className="text-xs font-bold text-slate-500 hover:text-slate-800 flex items-center gap-1.5 cursor-pointer"
            >
              ← Back to Jobs
            </button>
            <div className="text-right">
              <h2 className="text-sm font-bold text-slate-900 truncate max-w-[250px]">
                {selectedJob.title}
              </h2>
              <span className="text-[10px] text-slate-400 font-medium">Applicants Pool</span>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 md:p-6 pb-28 md:pb-6 space-y-4">
            {loadingApplicants ? (
              <div className="flex justify-center items-center py-20">
                <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
              </div>
            ) : applicants.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-slate-400">
                No applicants for this job yet.
              </div>
            ) : (
              applicants.map((app) => {
                const profile = app.profiles || {};
                const isSelected = app.status === "selected";
                const isRejected = app.status === "rejected";
                const isPending = app.status === "pending";

                return (
                  <div
                    key={app.id}
                    className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-blue-100 text-blue-600 font-bold flex items-center justify-center shrink-0 border border-slate-100">
                          {profile.avatar_url ? (
                            <img
                              src={profile.avatar_url}
                              alt={profile.full_name}
                              className="w-full h-full rounded-full object-cover"
                            />
                          ) : (
                            profile.full_name?.charAt(0).toUpperCase() || "?"
                          )}
                        </div>
                        <div>
                          <Link to={`/worker-profile/${profile.id}`} className="font-bold text-slate-800 text-sm hover:text-blue-600 transition">
                            {profile.full_name || "Anonymous Worker"}
                          </Link>
                          <p className="text-[10px] text-slate-400 mt-0.5">
                            {profile.rating ? (
                              <>
                                <strong className="text-slate-800">{profile.rating}</strong>
                                <span className="text-slate-400"> ⭐ · {profile.reviews_count || 0} reviews</span>
                              </>
                            ) : (
                              "—"
                            )}
                          </p>
                        </div>
                      </div>

                      <div>
                        {isSelected && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-green-50 border border-green-200 text-green-700">
                            <CheckCircleIcon className="w-3.5 h-3.5" /> Selected
                          </span>
                        )}
                        {isRejected && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-red-50 border border-red-200 text-red-700">
                            <XCircleIcon className="w-3.5 h-3.5" /> Rejected
                          </span>
                        )}
                        {isPending && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-50 border border-amber-200 text-amber-700">
                            <ClockIcon className="w-3.5 h-3.5" /> Pending Review
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4 text-xs bg-slate-50 rounded-xl p-3 border border-slate-100">
                      <div className="space-y-1">
                        <span className="font-bold uppercase tracking-wider text-slate-400 block text-[9px]">Proposed Bid</span>
                        <span className="font-bold text-slate-800 text-sm">{formatCurrencyWithUnit(app.bid_amount, "day")}</span>
                      </div>
                      <div className="space-y-1">
                        <span className="font-bold uppercase tracking-wider text-slate-400 block text-[9px]">Profession</span>
                        <p className="text-slate-700 font-medium truncate">{profile.skills_or_company || "General Labor"}</p>
                      </div>
                      <div className="space-y-1">
                        <span className="font-bold uppercase tracking-wider text-slate-400 block text-[9px]">Experience</span>
                        <p className="text-slate-700 font-medium truncate">{profile.experience || "Not listed"}</p>
                      </div>
                      <div className="space-y-1 col-span-2 border-t border-slate-50 pt-2">
                        <span className="font-bold uppercase tracking-wider text-slate-400 block text-[9px]">Address</span>
                        <p className="text-slate-700 font-medium truncate">{profile.address || "Chennai, India"}</p>
                      </div>
                    </div>

                    {app.proposal && (
                      <div className="space-y-1">
                        <span className="text-[10px] text-slate-400 font-semibold block uppercase">Cover Letter / Proposal</span>
                        <p className="text-xs text-slate-600 bg-blue-50/20 border border-blue-50/50 p-3 rounded-xl leading-relaxed whitespace-pre-wrap">
                          {app.proposal}
                        </p>
                      </div>
                    )}

                    <div className="grid grid-cols-2 md:flex md:flex-wrap items-center gap-2 pt-3 border-t border-slate-100">
                      <button
                        onClick={() => handleMessage(profile)}
                        className="col-span-2 md:col-span-1 flex justify-center items-center gap-1.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold text-[10px] md:text-xs px-3.5 py-2 rounded-xl shadow-xs transition"
                      >
                        <ChatBubbleLeftRightIcon className="w-4 h-4 text-slate-500" />
                        Message
                      </button>

                      {isPending && selectedJob?.status !== "closed" && (
                        <>
                          <button
                            onClick={() => handleAccept(app.id, app.user_id)}
                            className="flex justify-center items-center gap-1 bg-green-600 hover:bg-green-700 text-white font-bold text-[10px] md:text-xs px-3.5 py-2 rounded-xl shadow-xs transition"
                          >
                            <CheckIcon className="w-3.5 h-3.5 md:w-4 md:h-4" />
                            Accept
                          </button>
                          <button
                            onClick={() => handleReject(app.id, app.user_id)}
                            className="flex justify-center items-center gap-1 bg-red-50 hover:bg-red-100 text-red-650 font-bold text-[10px] md:text-xs px-3.5 py-2 rounded-xl transition"
                          >
                            <XMarkIcon className="w-3.5 h-3.5 md:w-4 md:h-4" />
                            Reject
                          </button>
                        </>
                      )}
                      {isSelected && user?.id === selectedJob.user_id && (
                        <div className="col-span-2 w-full">
                          <div className="mt-3 p-4 bg-slate-50 border border-slate-100 rounded-xl">
                            <h4 className="text-sm font-bold text-slate-900 mb-3">Job Progress</h4>
                            {app.tracking_status === "completed" && (
                              <div className="mb-3 flex items-center gap-2">
                                <label className="text-xs font-semibold text-slate-500">Final Cost (₹)</label>
                                <input
                                  type="number"
                                  min="0"
                                  defaultValue={app.final_cost || app.bid_amount || selectedJob.salary || ""}
                                  onBlur={(e) => {
                                    const val = parseFloat(e.target.value);
                                    if (val > 0 && val !== app.final_cost) handleSetFinalCost(app, val);
                                  }}
                                  className="w-28 border border-slate-200 rounded-lg px-2 py-1 text-xs"
                                />
                              </div>
                            )}
                            <StatusTracker
                              trackingStatus={app.tracking_status}
                              role="hirer"
                              busy={trackingBusyId === app.id}
                              timestamps={{
                                accepted_at: app.accepted_at,
                                on_the_way_at: app.on_the_way_at,
                                arrived_at: app.arrived_at,
                                started_at: app.started_at,
                                completion_requested_at: app.completion_requested_at,
                                completed_at: app.completed_at,
                                closed_at: app.closed_at,
                              }}
                              checkinLat={app.checkin_lat}
                              checkinLng={app.checkin_lng}
                              cancelReason={app.cancel_reason}
                              disputeReason={app.dispute_reason}
                              applicationId={app.id}
                              workerId={app.user_id}
                              jobId={selectedJob.id}
                              jobTitle={selectedJob.title}
                              jobAddress={selectedJob.fulladdress || selectedJob.location}
                              jobLat={selectedJob.job_lat}
                              jobLng={selectedJob.job_lng}
                              finalCost={app.final_cost}
                              customerName={user?.user_metadata?.name}
                              customerEmail={user?.email}
                              workerName={profile.full_name}
                              onConfirmCompletion={() => handleConfirmCompletion(app)}
                              onReopen={() => handleReopen(app)}
                              onReportIssue={(reason) => handleReportIssue(app, reason)}
                              onCancel={(reason) => handleCancelBooking(app, reason)}
                              onClose={() => handleCloseBooking(app)}
                              onPaid={(updatedApp) => handlePaid(app, updatedApp)}
                            />
                          </div>

                          {app.tracking_status === "completed" && (
                            <div className="mt-3 p-4 bg-slate-50 border border-slate-100 rounded-xl">
                              <h4 className="text-sm font-bold text-slate-900 mb-2">Rate this worker</h4>
                              <RatingForm
                                jobId={selectedJob.id}
                                workerId={app.user_id}
                                hirerId={user.id}
                                onSaved={async () => {
                                  setRefreshingRating(true);
                                  try {
                                    await handleViewApplicants(selectedJob);
                                    await fetchPostedJobs();
                                  } catch (err) {
                                    console.error(err);
                                  } finally {
                                    setRefreshingRating(false);
                                  }
                                }}
                              />
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
