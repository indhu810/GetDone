import { useState, useEffect } from "react";
import {
  HiOutlineLocationMarker,
  HiOutlineCalendar,
  HiOutlineClock,
  HiOutlineUsers,
  HiStar,
  HiOutlineBookmark,
  HiBookmark,
} from "react-icons/hi";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/Usercontext";
import { toggleSaveJob, getSavedJobIds } from "../server/Jobserver";
import { JobCardsSkeleton } from "./Skeletons";
import { toast } from "react-hot-toast";
import { formatCurrency } from "../lib/currency";

export default function JobCard({ jobs, loading }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [savedJobIds, setSavedJobIds] = useState([]);

  useEffect(() => {
    if (user) {
      getSavedJobIds(user.id)
        .then(setSavedJobIds)
        .catch((err) => console.error("Error getting saved job IDs:", err));
    } else {
      setSavedJobIds([]);
    }
  }, [user]);

  const handleSaveToggle = async (e, jobId) => {
    e.stopPropagation();
    if (!user) {
      toast.error("Please log in to save jobs!");
      return;
    }
    try {
      const res = await toggleSaveJob(user.id, jobId);
      if (res.status === "saved") {
        setSavedJobIds((prev) => [...prev, jobId]);
        toast.success("Job saved successfully!");
      } else {
        setSavedJobIds((prev) => prev.filter((id) => id !== jobId));
        toast.success("Job removed from saved jobs!");
      }
    } catch (err) {
      console.error("Error toggling save job:", err);
      toast.error("Failed to save/unsave job.");
    }
  };

  if (loading) {
    return <JobCardsSkeleton count={6} />;
  }

  if (!jobs || jobs.length === 0) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
        <div className="flex-grow flex flex-col items-center justify-center gap-3 text-center px-4">
          <span className="text-5xl">🔍</span>
          <p className="text-slate-600 text-lg font-semibold">No jobs found</p>
          <p className="text-slate-400 text-sm">
            Try adjusting your search or clearing the filters.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 pt-10 pb-24 md:pb-10 px-4">
      <div className="max-w-7xl mx-auto">
        <h1 className="text-3xl font-bold text-slate-900 mb-2">Today's Jobs</h1>
        <p className="text-gray-500 text-sm mb-8">{jobs.length} job{jobs.length !== 1 ? "s" : ""} found</p>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {jobs.map((job) => (
            <div
              key={job.id}
              className="bg-white border border-gray-200 rounded-xl p-6 hover:shadow-lg hover:border-gray-300 transition-all duration-200 flex flex-col h-full"
            >
              {/* Header: Company Avatar, Title, and Salary */}
              <div className="flex justify-between items-start mb-4">
                <div className="flex gap-4 min-w-0">
                  <div className="w-12 h-12 bg-gray-50 text-gray-600 rounded-lg border border-gray-200 flex items-center justify-center font-bold text-lg shrink-0">
                    {job.company ? job.company.charAt(0).toUpperCase() : "E"}
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-lg font-bold text-gray-900 leading-tight truncate">
                      {job.title}
                    </h2>
                    <p className="text-sm text-gray-500 mt-1 truncate">
                      {job.company || "Employer"}
                    </p>
                  </div>
                </div>
                {/* Salary */}
                <div className="text-right shrink-0 ml-4 flex flex-col items-end">
                  {job.paymentmodel === 'bid' || job.paymentmodel?.toLowerCase().includes('bid') ? (
                    <span className="text-sm font-bold text-blue-700 bg-blue-50 border border-blue-100 px-2.5 py-1 rounded-md">
                      Open Bids
                    </span>
                  ) : (
                    <>
                      <span className="text-lg font-bold text-gray-900">{formatCurrency(job.salary)}</span>
                      <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mt-0.5">
                        {job.paymentmodel}
                      </span>
                    </>
                  )}
                </div>
              </div>

              {/* Badges Row (rating removed — worker ratings live on profiles) */}
              <div className="flex flex-wrap items-center gap-2 mb-5">
                <span className="px-2.5 py-1 text-[11px] font-semibold text-red-700 bg-red-50 border border-red-100 rounded">
                  Urgent Hiring
                </span>
              </div>

              {/* Details List (Structured Info Box) */}
              <div className="bg-slate-50 border border-slate-100 rounded-xl p-4 space-y-2.5 text-sm text-gray-600 mb-6 flex-1">
                <div className="flex items-start gap-3">
                  <HiOutlineLocationMarker className="w-4 h-4 text-gray-400 mt-0.5 shrink-0" />
                  <span className="truncate leading-snug">{job.location}</span>
                </div>

                <div className="flex items-center gap-3">
                  <HiOutlineCalendar className="w-4 h-4 text-gray-400 shrink-0" />
                  <span>Starts: <span className="font-medium text-gray-800">{job.startDate || job.start_date || "—"}</span></span>
                </div>

                <div className="flex items-center gap-3">
                  <HiOutlineClock className="w-4 h-4 text-gray-400 shrink-0" />
                  <span>
                    {job.time || "Flexible"} <span className="text-gray-400">{job.duration ? `(${job.duration})` : ""}</span>
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <HiOutlineUsers className="w-4 h-4 text-gray-400 shrink-0" />
                  <span>
                    <span className="font-medium text-gray-800">{job.workersNeeded || job.workers_needed || "1"}</span> Workers needed
                  </span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex gap-2">
                <button
                  className="flex-1 bg-white border border-blue-600 text-blue-600 font-semibold text-sm py-2.5 rounded-lg hover:bg-blue-50 transition-colors"
                  onClick={() => navigate(`/job-find/${job.id}`)}
                >
                  View Details
                </button>
                <button
                  onClick={(e) => handleSaveToggle(e, job.id)}
                  className={`px-3 border rounded-lg transition-colors flex items-center justify-center  ${savedJobIds.includes(job.id)
                    ? "bg-blue-50 border-blue-600 text-blue-600 hover:bg-blue-100 border-none"
                    : "bg-white border-gray-300 text-gray-400 hover:text-gray-600 hover:bg-gray-50"
                    }`}
                  title={savedJobIds.includes(job.id) ? "Unsave Job" : "Save Job"}
                >
                  {savedJobIds.includes(job.id) ? (
                    <HiBookmark className="w-5 h-5 text-blue-600 " />
                  ) : (
                    <HiOutlineBookmark className="w-5 h-5" />
                  )}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}