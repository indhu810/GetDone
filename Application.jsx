import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import ApplicationSidebar from './Accountsidebar';
import { HiOutlineChatAlt2 } from "react-icons/hi";
import { getApplications, startWork, requestCompletion, raiseDispute, cancelTracking, markOnTheWay, markArrived } from "../server/Jobserver";
import StatusTracker from "./StatusTracker";
import { useAuth } from '../context/Usercontext'
import { getOrCreateConversation } from "../server/Chatserver";
import { toast } from "react-hot-toast";
import {
  BriefcaseIcon,
  ClockIcon,
  CheckCircleIcon,
  XCircleIcon,
  MapPinIcon,
  CalendarDaysIcon,
  CurrencyRupeeIcon,
  StarIcon,

  BuildingOfficeIcon,
  ArrowRightIcon,
} from "@heroicons/react/24/solid";
import {
  ArrowTopRightOnSquareIcon,
} from "@heroicons/react/24/outline";
import { formatCurrency } from "../lib/currency";

// ─────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────


/** Derive summary counts from the applications array */
function computeStats(applications) {
  return {
    total: applications.length,
    pending: applications.filter((a) => a.status === "pending").length,
    selected: applications.filter((a) => a.status === "selected").length,
    rejected: applications.filter((a) => a.status === "rejected").length,
    companies: new Set(applications.map((a) => a.company)).size,
  };
}

/** Config for each status variant — badge, icon, label */
const STATUS_CONFIG = {
  pending: {
    label: "Pending",
    icon: ClockIcon,
    badgeBg: "bg-amber-50",
    badgeBorder: "border-amber-200",
    badgeText: "text-amber-700",
    iconColor: "text-amber-500",
    dotColor: "bg-amber-400",
  },
  selected: {
    label: "Selected",
    icon: CheckCircleIcon,
    badgeBg: "bg-emerald-50",
    badgeBorder: "border-emerald-200",
    badgeText: "text-emerald-700",
    iconColor: "text-emerald-500",
    dotColor: "bg-emerald-400",
  },
  rejected: {
    label: "Rejected",
    icon: XCircleIcon,
    badgeBg: "bg-red-50",
    badgeBorder: "border-red-200",
    badgeText: "text-red-700",
    iconColor: "text-red-500",
    dotColor: "bg-red-400",
  },
};

const FILTER_OPTIONS = [
  { key: "all", label: "All" },
  { key: "pending", label: "Pending" },
  { key: "selected", label: "Selected" },
  { key: "rejected", label: "Rejected" },
];

// ─────────────────────────────────────────────
// SUB-COMPONENTS
// ─────────────────────────────────────────────

/** Hero stats chip shown inside the gradient banner */
function HeroStatChip({ icon: Icon, label, count, bg, text, border }) {
  return (
    <div
      className={`flex items-center gap-1.5 md:gap-2 px-3 py-1.5 md:px-4 md:py-2 rounded-full border backdrop-blur-sm ${bg} ${border}`}
    >
      <Icon className={`w-3.5 h-3.5 md:w-4 md:h-4 ${text}`} />
      <span className={`text-[10px] md:text-xs font-semibold ${text}`}>
        {label}
        <span className="ml-1.5 font-extrabold">{count}</span>
      </span>
    </div>
  );
}

/** Status badge rendered on the application card */
function StatusBadge({ status }) {
  const cfg = STATUS_CONFIG[status];
  if (!cfg) return null;
  const Icon = cfg.icon;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${cfg.badgeBg} ${cfg.badgeBorder} ${cfg.badgeText}`}
    >
      <Icon className={`w-3.5 h-3.5 ${cfg.iconColor}`} />
      {cfg.label}
    </span>
  );
}

/** Individual application card */
function ApplicationCard({ application, onViewJob, trackingBusyId, onStart, onMarkOnTheWay, onMarkArrived, onRequestCompletion, onReportIssue, onCancel }) {

  const navigate = useNavigate();
  const { user } = useAuth();
  const {
    id,
    jobTitle,
    company,
    status,
    location,
    bidAmount,
    appliedDate,
    jobId,
    employerId,
    trackingStatus,
    acceptedAt,
    onTheWayAt,
    arrivedAt,
    startedAt,
    completionRequestedAt,
    completedAt,
    closedAt,
    cancelReason,
    disputeReason,
    checkinLat,
    checkinLng,
    finalCost,
    jobAddress,
    jobLat,
    jobLng,
  } = application;
  const handleChat = async () => {
    console.log("handleChat initiated. Values:", { jobId, workerId: user?.id, employerId });
    if (!jobId || !user?.id || !employerId) {
      console.error("Missing values in handleChat:", { jobId, workerId: user?.id, employerId });
      toast.error("Missing conversation parameters. Could not start chat.");
      return;
    }

    if (user.id === employerId) {
      console.warn("Self-chat warning: You are trying to message yourself. Prevented creation.");
      toast.error("You cannot chat with yourself. You are the poster of this job.");
      return;
    }

    try {
      const conversation = await getOrCreateConversation(
        jobId,
        user.id,
        employerId
      );

      console.log("getOrCreateConversation result:", conversation);

      if (!conversation?.id) {
        console.error("Conversation not created or retrieved:", conversation);
        toast.error("Failed to access chat conversation.");
        return;
      }

      navigate(`/account/chat/${conversation.id}`);
    } catch (err) {
      console.error("Error in handleChat:", err);
      toast.error(err.message);
    }
  };



  return (
    <div className="group bg-white border border-slate-200 rounded-2xl p-5 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 flex flex-col gap-4 col-span-9">

      {/* ── Top Row: Title + Status ── */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-base font-extrabold text-slate-900 leading-tight truncate">
            {jobTitle}
          </h3>
          <div className="flex items-center gap-1.5 mt-1">
            <BuildingOfficeIcon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="text-sm text-slate-500 font-medium truncate">{company}</span>
          </div>
        </div>
        <div className="shrink-0">
          <StatusBadge status={status} />
        </div>
      </div>

      <div className="flex items-center gap-4 flex-wrap">
        <div className="flex items-center gap-1.5">
          <MapPinIcon className="w-4 h-4 text-slate-400" />
          <span className="text-sm text-slate-500">{location}</span>
        </div>
      </div>

      {/* ── Job Progress Tracker (once selected) ── */}
      {status === "selected" && (
        <>
          <div className="border-t border-slate-100" />
          <div className="bg-slate-50 border border-slate-100 rounded-xl p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">Job Progress</p>
            <StatusTracker
              trackingStatus={trackingStatus}
              role="worker"
              busy={trackingBusyId === id}
              timestamps={{
                accepted_at: acceptedAt,
                on_the_way_at: onTheWayAt,
                arrived_at: arrivedAt,
                started_at: startedAt,
                completion_requested_at: completionRequestedAt,
                completed_at: completedAt,
                closed_at: closedAt,
              }}
              checkinLat={checkinLat}
              checkinLng={checkinLng}
              cancelReason={cancelReason}
              disputeReason={disputeReason}
              applicationId={id}
              workerId={user?.id}
              jobId={jobId}
              jobTitle={jobTitle}
              jobAddress={jobAddress}
              jobLat={jobLat}
              jobLng={jobLng}
              finalCost={finalCost}
              customerName={company}
              onStart={() => onStart(application)}
              onMarkOnTheWay={() => onMarkOnTheWay(application)}
              onMarkArrived={() => onMarkArrived(application)}
              onRequestCompletion={() => onRequestCompletion(application)}
              onReportIssue={(reason) => onReportIssue(application, reason)}
              onCancel={(reason) => onCancel(application, reason)}
            />
          </div>
        </>
      )}

      {/* ── Divider ── */}
      <div className="border-t border-slate-100" />

      {/* ── Bottom Row: Bid + Date ── */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <p className="text-[11px] text-slate-400 font-semibold uppercase tracking-wider mb-0.5">
            Your Bid
          </p>
          <div className="flex items-baseline gap-0.5">
            <CurrencyRupeeIcon className="w-4 h-4 text-blue-600 mb-0.5" />
            <span className="text-xl font-extrabold text-slate-900">
              {formatCurrency(bidAmount)}
            </span>
            <span className="text-xs text-slate-400 ml-0.5">/day</span>
          </div>
        </div>
        <div className="flex items-center gap-1.5 text-slate-500">
          <CalendarDaysIcon className="w-4 h-4 text-slate-400" />
          <span className="text-sm">{appliedDate}</span>
        </div>
      </div>

      {/* ── Card Footer: Actions ── */}
      <div className="flex items-center justify-between gap-3 pt-1">
        <button
          onClick={() => onViewJob(jobId)}
          className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold px-5 py-2.5 rounded-xl shadow-sm hover:shadow-md transition-all duration-200 cursor-pointer"
        >
          View Job
          <ArrowRightIcon className="w-4 h-4" />
        </button>
        <button
          className="group flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-blue-50 hover:border-blue-200 hover:text-blue-600 shadow-sm hover:shadow-md transition-all duration-200"
          onClick={() => handleChat()}
        >
          <HiOutlineChatAlt2 className="text-lg group-hover:scale-110 transition-transform" />
          <span className="font-semibold text-sm">Message Employer</span>
        </button>
        {/* <button
  onClick={() => handleDelete(jobId)}
  className="flex items-center gap-2 bg-red-600 hover:bg-red-700 text-white text-sm font-bold px-5 py-2.5 rounded-xl shadow-sm hover:shadow-md transition-all duration-200 cursor-pointer"
>
  Delete
</button> */}
      </div>
    </div>
  );
}

/** Shown when the filtered list is empty */
function EmptyState({ isFiltered, onFindJobs }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 px-6 text-center">
      <div className="w-20 h-20 bg-slate-100 rounded-full flex items-center justify-center mb-5">
        <BriefcaseIcon className="w-9 h-9 text-slate-400" />
      </div>
      <h3 className="text-xl font-extrabold text-slate-900 mb-2">
        {isFiltered ? "No matches found" : "No Applications Yet"}
      </h3>
      <p className="text-slate-500 text-sm max-w-xs leading-relaxed mb-7">
        {isFiltered
          ? "Try selecting a different filter to see your applications."
          : "Start applying to gigs and all your applications will be tracked here."}
      </p>
      {!isFiltered && (
        <button
          onClick={onFindJobs}
          className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold px-6 py-3 rounded-xl shadow-sm hover:shadow-md transition-all duration-200 cursor-pointer"
        >
          <BriefcaseIcon className="w-4 h-4" />
          Find Jobs
        </button>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────
// MAIN PAGE
// ─────────────────────────────────────────────

export default function MyApplications() {
  const navigate = useNavigate();
  const { user } = useAuth();   // ✅ correct place

  const [activeFilter, setActiveFilter] = useState("all");
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [trackingBusyId, setTrackingBusyId] = useState(null);

  useEffect(() => {
    if (user?.id) {
      fetchApplications(user.id);
      console.log("User ID:", user.id); // Log the user ID for debugging
    }
  }, [user]);

  async function fetchApplications(PROFILE_ID) {
    try {
      console.log("fetchApplications initiated for profile:", PROFILE_ID);
      const data = await getApplications(PROFILE_ID);
      console.log("fetchApplications raw response data:", data);
      
      const formattedApplications = data.map((item) => {
        console.log(`Mapping application id: ${item.id}. Linked job:`, item.jobs);
        console.log(`Derived employerId (item.jobs.user_id):`, item.jobs?.user_id);
        
        return {
          id: item.id,
          jobTitle: item.jobs?.title || "No Title",
          company: item.jobs?.company || "No Company",
          // rating removed from jobs; profile-level ratings are shown on profile pages
          rating: 0,
          location: item.jobs?.location || "Remote",
          status: item.status,
          bidAmount: item.bid_amount || 0,
          employerId: item.jobs?.user_id,
          appliedDate: new Date(item.created_at).toLocaleDateString(),
          jobId: item.job_id,
          trackingStatus: item.tracking_status,
          acceptedAt: item.accepted_at,
          onTheWayAt: item.on_the_way_at,
          arrivedAt: item.arrived_at,
          startedAt: item.started_at,
          completionRequestedAt: item.completion_requested_at,
          completedAt: item.completed_at,
          closedAt: item.closed_at,
          cancelReason: item.cancel_reason,
          disputeReason: item.dispute_reason,
          checkinLat: item.checkin_lat,
          checkinLng: item.checkin_lng,
          finalCost: item.final_cost,
          paymentStatus: item.payment_status,
          jobAddress: item.jobs?.fulladdress || item.jobs?.location,
          jobLat: item.jobs?.job_lat,
          jobLng: item.jobs?.job_lng,
        };
      });

      console.log("Formatted applications output:", formattedApplications);
      setApplications(formattedApplications);
    } catch (error) {
      console.error("Error in fetchApplications:", error);
    } finally {
      setLoading(false);
    }
  }

  const applyTrackingUpdate = (appId, updated) => {
    setApplications((prev) =>
      prev.map((a) =>
        a.id === appId
          ? {
              ...a,
              trackingStatus: updated.tracking_status,
              acceptedAt: updated.accepted_at,
              onTheWayAt: updated.on_the_way_at,
              arrivedAt: updated.arrived_at,
              startedAt: updated.started_at,
              completionRequestedAt: updated.completion_requested_at,
              completedAt: updated.completed_at,
              closedAt: updated.closed_at,
              cancelReason: updated.cancel_reason,
              disputeReason: updated.dispute_reason,
              checkinLat: updated.checkin_lat,
              checkinLng: updated.checkin_lng,
              finalCost: updated.final_cost,
              paymentStatus: updated.payment_status,
            }
          : a
      )
    );
  };

  const handleStart = async (application) => {
    setTrackingBusyId(application.id);
    try {
      const checkin = await new Promise((resolve) => {
        if (!navigator.geolocation) {
          resolve(null);
          return;
        }
        navigator.geolocation.getCurrentPosition(
          (pos) =>
            resolve({
              lat: pos.coords.latitude,
              lng: pos.coords.longitude,
              accuracy: pos.coords.accuracy,
            }),
          () => resolve(null), // user denied or unavailable — still let them start work
          { enableHighAccuracy: true, timeout: 8000 }
        );
      });

      const updated = await startWork(application.id, user.id, application.employerId, application.jobTitle, checkin);
      applyTrackingUpdate(application.id, updated);
      toast.success(checkin ? "Job started — location check-in recorded." : "Job marked as started!");
    } catch (err) {
      console.error("Error starting work:", err);
      toast.error(err.message || "Failed to start job.");
    } finally {
      setTrackingBusyId(null);
    }
  };

  const handleMarkOnTheWay = async (application) => {
    setTrackingBusyId(application.id);
    try {
      const updated = await markOnTheWay(application.id, user.id, application.employerId, application.jobTitle);
      applyTrackingUpdate(application.id, updated);
      toast.success("Client notified — you're on the way!");
    } catch (err) {
      console.error("Error marking on the way:", err);
      toast.error(err.message || "Failed to update status.");
    } finally {
      setTrackingBusyId(null);
    }
  };

  const handleMarkArrived = async (application) => {
    setTrackingBusyId(application.id);
    try {
      const checkin = await new Promise((resolve) => {
        if (!navigator.geolocation) return resolve(null);
        navigator.geolocation.getCurrentPosition(
          (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
          () => resolve(null),
          { enableHighAccuracy: true, timeout: 8000 }
        );
      });
      const updated = await markArrived(application.id, user.id, application.employerId, application.jobTitle, checkin);
      applyTrackingUpdate(application.id, updated);
      toast.success("Marked as arrived!");
    } catch (err) {
      console.error("Error marking arrived:", err);
      toast.error(err.message || "Failed to update status.");
    } finally {
      setTrackingBusyId(null);
    }
  };

  const handleRequestCompletion = async (application) => {
    setTrackingBusyId(application.id);
    try {
      const updated = await requestCompletion(application.id, user.id, application.employerId, application.jobTitle);
      applyTrackingUpdate(application.id, updated);
      toast.success("Marked as done — waiting for client confirmation.");
    } catch (err) {
      console.error("Error requesting completion:", err);
      toast.error(err.message || "Failed to mark as done.");
    } finally {
      setTrackingBusyId(null);
    }
  };

  const handleReportIssue = async (application, reason) => {
    setTrackingBusyId(application.id);
    try {
      const updated = await raiseDispute(application.id, user.id, application.employerId, application.jobTitle, reason);
      applyTrackingUpdate(application.id, updated);
      toast.success("Dispute raised.");
    } catch (err) {
      console.error("Error raising dispute:", err);
      toast.error(err.message || "Failed to raise dispute.");
    } finally {
      setTrackingBusyId(null);
    }
  };

  const handleCancel = async (application, reason) => {
    setTrackingBusyId(application.id);
    try {
      const updated = await cancelTracking(application.id, user.id, application.employerId, application.jobTitle, reason);
      applyTrackingUpdate(application.id, updated);
      toast.success("Booking cancelled.");
    } catch (err) {
      console.error("Error cancelling booking:", err);
      toast.error(err.message || "Failed to cancel booking.");
    } finally {
      setTrackingBusyId(null);
    }
  };

  // Derive statistics from data
  const stats = computeStats(applications);

  // Filter applications based on active pill
  const filteredApplications =
    activeFilter === "all"
      ? applications
      : applications.filter((a) => a.status === activeFilter);

  const handleViewJob = (jobId) => {
    navigate(`/job-find/${jobId}`);
  };

  const handleFindJobs = () => {
    navigate("/job-find");
  };

  if (loading) {
    return (
      <div className="p-10 text-center text-slate-500 font-semibold">
        Loading Applications...
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-slate-50 overflow-hidden font-sans">
      <div className="flex-1 overflow-y-auto p-4 pb-28 md:p-6 md:pb-6 space-y-6">
        <div className="max-w-5xl mx-auto space-y-6">

          {/* ════════════════════════════════════════
              SECTION 1 — Hero Dashboard Card
          ════════════════════════════════════════ */}
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-800 p-5 md:p-7 shadow-lg shadow-blue-200">

            {/* Subtle background texture rings */}
            <div className="absolute -top-12 -right-12 w-40 h-40 md:w-52 md:h-52 rounded-full bg-white/5 pointer-events-none" />
            <div className="absolute -bottom-16 -left-10 w-48 h-48 md:w-64 md:h-64 rounded-full bg-white/5 pointer-events-none" />

            {/* Top: Icon + Title */}
            <div className="relative flex items-start gap-3 md:gap-4 mb-4 md:mb-5">
              <div className="w-10 h-10 md:w-12 md:h-12 bg-white/15 rounded-xl md:rounded-2xl flex items-center justify-center shrink-0">
                <BriefcaseIcon className="w-5 h-5 md:w-6 md:h-6 text-white" />
              </div>
              <div>
                <h1 className="text-xl md:text-2xl font-extrabold text-white leading-tight">
                  My Applications
                </h1>
                <p className="text-blue-200 text-xs md:text-sm mt-0.5">
                  Track your job applications and opportunities.
                </p>
              </div>
            </div>

            {/* Summary Numbers */}
            <div className="relative flex items-center gap-4 md:gap-6 mb-5 md:mb-6">
              <div>
                <p className="text-2xl md:text-3xl font-extrabold text-white">{stats.total}</p>
                <p className="text-blue-200 text-[10px] md:text-xs font-semibold uppercase tracking-wider mt-0.5">
                  Total Applications
                </p>
              </div>
              <div className="w-px h-8 md:h-10 bg-white/20" />
              <div>
                <p className="text-2xl md:text-3xl font-extrabold text-white">{stats.companies}</p>
                <p className="text-blue-200 text-[10px] md:text-xs font-semibold uppercase tracking-wider mt-0.5">
                  Companies Applied
                </p>
              </div>
            </div>

            {/* Status Chips */}
            <div className="relative flex flex-wrap gap-2">
              <HeroStatChip
                icon={ClockIcon}
                label="Pending"
                count={stats.pending}
                bg="bg-amber-400/15"
                border="border-amber-300/30"
                text="text-amber-200"
              />
              <HeroStatChip
                icon={CheckCircleIcon}
                label="Selected"
                count={stats.selected}
                bg="bg-emerald-400/15"
                border="border-emerald-300/30"
                text="text-emerald-200"
              />
              <HeroStatChip
                icon={XCircleIcon}
                label="Rejected"
                count={stats.rejected}
                bg="bg-red-400/15"
                border="border-red-300/30"
                text="text-red-200"
              />
            </div>
          </div>

          {/* ════════════════════════════════════════
              SECTION 2 — Filter Pills
          ════════════════════════════════════════ */}
          <div className="flex items-center gap-2 flex-wrap">
            {FILTER_OPTIONS.map((option) => {
              const isActive = activeFilter === option.key;
              return (
                <button
                  key={option.key}
                  onClick={() => setActiveFilter(option.key)}
                  className={`px-4 py-1.5 md:px-5 md:py-2 rounded-full text-xs md:text-sm font-semibold border transition-all duration-200 cursor-pointer ${isActive
                      ? "bg-blue-600 text-white border-blue-600 shadow-sm shadow-blue-200"
                      : "bg-white text-slate-600 border-slate-200 hover:border-blue-300 hover:text-blue-600"
                    }`}
                >
                  {option.label}
                  {option.key !== "all" && (
                    <span
                      className={`ml-1.5 md:ml-2 text-[10px] md:text-xs font-bold px-1.5 py-0.5 rounded-full ${isActive ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500"
                        }`}
                    >
                      {stats[option.key]}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* ════════════════════════════════════════
              SECTION 3 — Applications List
              SECTION 4 — Empty State (conditional)
          ════════════════════════════════════════ */}
          {filteredApplications.length === 0 ? (
            <EmptyState
              isFiltered={activeFilter !== "all"}
              onFindJobs={handleFindJobs}
            />
          ) : (
            <div className="space-y-4">
              {filteredApplications.map((application) => (
                <ApplicationCard
                  key={application.id}
                  application={application}
                  onViewJob={handleViewJob}
                  trackingBusyId={trackingBusyId}
                  onStart={handleStart}
                  onMarkOnTheWay={handleMarkOnTheWay}
                  onMarkArrived={handleMarkArrived}
                  onRequestCompletion={handleRequestCompletion}
                  onReportIssue={handleReportIssue}
                  onCancel={handleCancel}
                />
              ))}
            </div>
          )}

        </div>
      </div>
    </div>
  );
}