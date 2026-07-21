import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/Usercontext";
import { getSavedJobs, toggleSaveJob } from "../server/Jobserver";
import {
  HiOutlineLocationMarker,
  HiOutlineCalendar,
  HiOutlineClock,
  HiBookmark,
} from "react-icons/hi";
import { formatCurrency } from "../lib/currency";

export default function SavedJobs() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchJobs = async () => {
    if (!user) return;
    try {
      setLoading(true);
      const data = await getSavedJobs(user.id);
      setJobs(data || []);
    } catch (error) {
      console.error("Error fetching saved jobs:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchJobs();
  }, [user]);

  const handleUnsave = async (e, jobId) => {
    e.stopPropagation();
    if (!user) return;
    try {
      await toggleSaveJob(user.id, jobId);
      // Remove from UI state immediately
      setJobs((prev) => prev.filter((j) => j.id !== jobId));
    } catch (err) {
      console.error("Error unsaving job:", err);
    }
  };

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="text-slate-500 font-medium animate-pulse">
          Loading saved jobs...
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-slate-50 p-4 md:p-6 min-h-0">
      {/* Hero Header */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-800 p-5 md:p-6 shadow-lg shadow-blue-200 shrink-0 mb-6">
        <div className="absolute -top-12 -right-12 w-40 h-40 rounded-full bg-white/5 pointer-events-none" />
        <div className="absolute -bottom-16 -left-10 w-48 h-48 rounded-full bg-white/5 pointer-events-none" />

        <div className="relative flex items-center gap-3">
          <div className="w-10 h-10 bg-white/15 rounded-xl flex items-center justify-center shrink-0">
            <HiBookmark className="w-5 h-5 text-white " />
          </div>
          <div>
            <h1 className="text-xl md:text-2xl font-extrabold text-white leading-tight">
              Saved Jobs
            </h1>
            <p className="text-blue-200 text-xs md:text-sm mt-0.5">
              Access your bookmarked opportunities ({jobs.length} total)
            </p>
          </div>
        </div>
      </div>

      {/* Main content list */}
      <div className="flex-1 overflow-y-auto pr-1">
        {jobs.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center px-4 bg-white rounded-2xl border border-slate-100">
            <span className="text-5xl mb-3">🔖</span>
            <p className="text-slate-600 text-lg font-semibold">No saved jobs yet</p>
            <p className="text-slate-400 text-sm mt-1 max-w-sm">
              Jobs you bookmark in the search page will appear here for easy access.
            </p>
            <button
              onClick={() => navigate("/job-find")}
              className="mt-5 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm rounded-xl shadow-sm transition"
            >
              Browse Jobs
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {jobs.map((job) => (
              <div
                key={job.id}
                className="bg-white border border-gray-200 rounded-xl p-5 hover:shadow-md hover:border-gray-300 transition-all duration-200 flex flex-col h-full justify-between"
              >
                <div>
                  {/* Header: Company Avatar, Title, and Salary */}
                  <div className="flex justify-between items-start mb-4">
                    <div className="flex gap-3 min-w-0">
                      <div className="w-10 h-10 bg-gray-50 text-gray-600 rounded-lg border border-gray-200 flex items-center justify-center font-bold text-base shrink-0">
                        {job.company ? job.company.charAt(0).toUpperCase() : "E"}
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-base font-bold text-gray-900 leading-tight truncate">
                          {job.title}
                        </h2>
                        <p className="text-xs text-gray-500 mt-0.5 truncate">
                          {job.company || "Employer"}
                        </p>
                      </div>
                    </div>
                    {/* Salary */}
                    <div className="text-right shrink-0 ml-3 flex flex-col items-end">
                      {job.paymentmodel === 'bid' || job.paymentmodel?.toLowerCase().includes('bid') ? (
                        <span className="text-xs font-bold text-blue-700 bg-blue-50 border border-blue-100 px-2 py-0.5 rounded-md">
                          Open Bids
                        </span>
                      ) : (
                        <>
                          <span className="text-base font-bold text-gray-900">{formatCurrency(job.salary)}</span>
                          <span className="text-[9px] font-bold text-gray-400 uppercase tracking-wider mt-0.5">
                            {job.paymentmodel}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Details List (Structured Info Box) */}
                  <div className="bg-slate-50 border border-slate-100 rounded-xl p-3 space-y-2 text-xs text-gray-600 mb-4">
                    <div className="flex items-start gap-2.5">
                      <HiOutlineLocationMarker className="w-3.5 h-3.5 text-gray-400 mt-0.5 shrink-0" />
                      <span className="truncate leading-snug">{job.location}</span>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <HiOutlineCalendar className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                      <span>Starts: <span className="font-medium text-gray-800">{job.startDate || job.start_date || "—"}</span></span>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <HiOutlineClock className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                      <span className="truncate">
                        {job.time || "Flexible"} {job.duration ? `(${job.duration})` : ""}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex gap-2">
                  <button
                    className="flex-1 bg-white border border-blue-600 text-blue-600 font-semibold text-xs py-2 rounded-lg hover:bg-blue-50 transition-colors"
                    onClick={() => navigate(`/job-find/${job.id}`)}
                  >
                    View Details
                  </button>
                  <button
                    onClick={(e) => handleUnsave(e, job.id)}
                    className="px-2.5 border border-red-200 bg-white-600 text-white rounded-lg hover:bg-blue-100 transition-colors flex items-center justify-center"
                    title="Remove from saved jobs"
                  >
                    <HiBookmark className="w-4 h-4 text-blue-600" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
