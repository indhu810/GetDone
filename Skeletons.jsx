/**
 * Skeletons.jsx
 * Reusable shimmer skeleton components for loading states.
 * Uses a custom shimmer keyframe via inline style for a smooth
 * left-to-right sweeping gradient — the same pattern used by
 * LinkedIn, Stripe, and Airbnb.
 */

import React from "react";

/* ─────────────────────────────────────────────────────────
   Base shimmer block — use this as the primitive building block
───────────────────────────────────────────────────────── */
export function Shimmer({ className = "" }) {
  return (
    <div
      className={`relative overflow-hidden bg-slate-200 rounded-xl ${className}`}
    >
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.6) 50%, transparent 100%)",
          backgroundSize: "200% 100%",
          animation: "shimmer 1.5s infinite",
        }}
      />
    </div>
  );
}

/* Inject global keyframe once */
if (typeof document !== "undefined") {
  const style = document.createElement("style");
  style.textContent = `
    @keyframes shimmer {
      0%   { background-position: 200% center; }
      100% { background-position: -200% center; }
    }
  `;
  document.head.appendChild(style);
}

/* ─────────────────────────────────────────────────────────
   Dashboard Skeleton
   Mirrors the AccountDashboard layout:
   - Dark hero banner placeholder
   - 2-column top cards
   - 3 full-width list cards
───────────────────────────────────────────────────────── */
export function DashboardSkeleton() {
  return (
    <div className="flex-1 overflow-y-auto bg-slate-50">
      {/* Hero banner placeholder */}
      <div className="bg-gradient-to-br from-slate-800 via-slate-900 to-slate-800 px-5 pt-8 pb-16 relative overflow-hidden">
        <div className="absolute inset-0 bg-white/5" />
        <div className="relative flex items-center gap-4">
          <Shimmer className="w-16 h-16 rounded-2xl shrink-0 bg-slate-700" />
          <div className="flex-1 space-y-2">
            <Shimmer className="h-3 w-20 bg-slate-700 rounded-full" />
            <Shimmer className="h-5 w-36 bg-slate-700" />
            <Shimmer className="h-3 w-48 bg-slate-700 rounded-full" />
          </div>
        </div>
        <div className="relative mt-6 flex gap-2">
          <Shimmer className="h-6 w-20 rounded-full bg-slate-700" />
          <Shimmer className="h-6 w-24 rounded-full bg-slate-700" />
        </div>
      </div>

      {/* Cards */}
      <div className="px-4 -mt-8 pb-6 space-y-3">
        {/* 2-column top cards */}
        <div className="grid grid-cols-2 gap-3">
          {[0, 1].map((i) => (
            <div key={i} className="bg-white rounded-2xl p-4 shadow-md ring-1 ring-slate-100 space-y-3">
              <div className="flex items-start justify-between">
                <Shimmer className="w-9 h-9 rounded-xl" />
              </div>
              <Shimmer className="h-8 w-12 rounded-lg" />
              <Shimmer className="h-3 w-20 rounded-full" />
              <Shimmer className="h-2.5 w-28 rounded-full" />
            </div>
          ))}
        </div>

        {/* 3 full-width list cards */}
        <div className="space-y-2.5">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="bg-white rounded-2xl px-4 py-3.5 shadow-sm ring-1 ring-slate-100 flex items-center gap-4"
            >
              <Shimmer className="w-11 h-11 rounded-xl shrink-0" />
              <div className="flex-1 space-y-2">
                <Shimmer className="h-3.5 w-28 rounded-full" />
                <Shimmer className="h-2.5 w-40 rounded-full" />
              </div>
              <Shimmer className="w-8 h-6 rounded-lg shrink-0" />
            </div>
          ))}
        </div>

        {/* Sign out button placeholder */}
        <Shimmer className="w-full h-12 rounded-2xl mt-1" />
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────
   Job Card Grid Skeleton
   Mirrors the Jobfindcard 3-column grid layout.
───────────────────────────────────────────────────────── */
export function JobCardsSkeleton({ count = 6 }) {
  return (
    <div className="min-h-screen bg-slate-50 pt-10 pb-24 md:pb-10 px-4">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <Shimmer className="h-8 w-40 mb-2 rounded-lg" />
        <Shimmer className="h-4 w-24 mb-8 rounded-full" />

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {Array.from({ length: count }).map((_, i) => (
            <div
              key={i}
              className="bg-white border border-gray-100 rounded-xl p-6 space-y-4 shadow-sm"
            >
              {/* Header row */}
              <div className="flex justify-between items-start">
                <div className="flex gap-3">
                  <Shimmer className="w-12 h-12 rounded-lg shrink-0" />
                  <div className="space-y-2 pt-0.5">
                    <Shimmer className="h-4 w-32 rounded-full" />
                    <Shimmer className="h-3 w-20 rounded-full" />
                  </div>
                </div>
                <div className="space-y-1.5 items-end flex flex-col">
                  <Shimmer className="h-5 w-16 rounded-full" />
                  <Shimmer className="h-2.5 w-10 rounded-full" />
                </div>
              </div>

              {/* Badges */}
              <div className="flex gap-2">
                <Shimmer className="h-6 w-24 rounded-md" />
                <Shimmer className="h-6 w-14 rounded-md" />
              </div>

              {/* Info box */}
              <div className="bg-slate-50 rounded-xl p-4 space-y-3">
                {[0, 1, 2, 3].map((j) => (
                  <div key={j} className="flex items-center gap-3">
                    <Shimmer className="w-4 h-4 rounded-full shrink-0" />
                    <Shimmer className="h-3 rounded-full flex-1" />
                  </div>
                ))}
              </div>

              {/* Action buttons */}
              <div className="flex gap-2">
                <Shimmer className="h-10 rounded-lg flex-1" />
                <Shimmer className="h-10 w-11 rounded-lg shrink-0" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────
   Saved Jobs Skeleton
   Mirrors the SavedJobs 2-column card grid.
───────────────────────────────────────────────────────── */
export function SavedJobsSkeleton() {
  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-slate-50 p-4 md:p-6 min-h-0">
      {/* Hero header */}
      <div className="bg-gradient-to-br from-blue-600 to-indigo-800 rounded-2xl p-5 mb-6 shrink-0">
        <div className="flex items-center gap-3">
          <Shimmer className="w-10 h-10 rounded-xl bg-white/20" />
          <div className="space-y-2 flex-1">
            <Shimmer className="h-5 w-32 bg-white/20 rounded-full" />
            <Shimmer className="h-3 w-48 bg-white/20 rounded-full" />
          </div>
        </div>
      </div>

      {/* Cards grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 overflow-y-auto">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="bg-white border border-gray-100 rounded-xl p-5 space-y-4 shadow-sm"
          >
            <div className="flex justify-between items-start">
              <div className="flex gap-3">
                <Shimmer className="w-10 h-10 rounded-lg shrink-0" />
                <div className="space-y-2 pt-0.5">
                  <Shimmer className="h-4 w-28 rounded-full" />
                  <Shimmer className="h-3 w-16 rounded-full" />
                </div>
              </div>
              <Shimmer className="h-5 w-14 rounded-full" />
            </div>
            <div className="bg-slate-50 rounded-xl p-3 space-y-2.5">
              {[0, 1, 2].map((j) => (
                <div key={j} className="flex items-center gap-2.5">
                  <Shimmer className="w-3.5 h-3.5 rounded-full shrink-0" />
                  <Shimmer className="h-2.5 rounded-full flex-1" />
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <Shimmer className="h-8 rounded-lg flex-1" />
              <Shimmer className="h-8 w-9 rounded-lg shrink-0" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────
   Generic Page Skeleton (for notifications, applications etc.)
───────────────────────────────────────────────────────── */
export function ListPageSkeleton({ rows = 4 }) {
  return (
    <div className="p-4 md:p-6 space-y-4">
      {/* Header banner */}
      <div className="rounded-2xl bg-gradient-to-br from-slate-700 to-slate-800 p-5 space-y-3">
        <Shimmer className="h-6 w-36 bg-white/20 rounded-full" />
        <Shimmer className="h-4 w-52 bg-white/20 rounded-full" />
        <div className="flex gap-2 pt-1">
          <Shimmer className="h-7 w-20 rounded-full bg-white/20" />
          <Shimmer className="h-7 w-20 rounded-full bg-white/20" />
          <Shimmer className="h-7 w-20 rounded-full bg-white/20" />
        </div>
      </div>

      {/* List rows */}
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="bg-white rounded-2xl p-4 shadow-sm ring-1 ring-slate-100 flex items-start gap-4"
        >
          <Shimmer className="w-12 h-12 rounded-xl shrink-0" />
          <div className="flex-1 space-y-2.5">
            <Shimmer className="h-4 w-3/4 rounded-full" />
            <Shimmer className="h-3 w-full rounded-full" />
            <Shimmer className="h-3 w-1/2 rounded-full" />
            <div className="flex gap-2 pt-1">
              <Shimmer className="h-8 w-28 rounded-lg" />
              <Shimmer className="h-8 w-20 rounded-lg" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
